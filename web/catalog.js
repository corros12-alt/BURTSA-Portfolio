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
/* Spanish listing symbols documented by BME; names include common search aliases. */
add('BME',[
 ['BBVA','BBVA','ES0113211835','Acción','Banco Bilbao Vizcaya Argentaria'],['SAN','Banco Santander','ES0113900J37','Acción','Santander'],['ITX','Inditex','ES0148396007','Acción','Zara'],['IBE','Iberdrola','ES0144580Y14'],['TEF','Telefónica','ES0178430E18','Acción','Telefonica Movistar'],['REP','Repsol','ES0173516115'],['CABK','CaixaBank','ES0140609019','Acción','La Caixa'],['SAB','Banco Sabadell','ES0113860A34','Acción','Sabadell'],['BKT','Bankinter','ES0113679I37'],['UNI','Unicaja Banco','ES0180907000','Acción','Unicaja'],['MAP','Mapfre','ES0124244E34'],['AENA','Aena','ES0105046009'],['AMS','Amadeus IT Group','ES0109067019','Acción','Amadeus'],['ACS','ACS','ES0167050915'],['ACX','Acerinox','ES0132105018'],['ANA','Acciona','ES0125220311'],['ANE','Acciona Energía','ES0105563003'],['CLNX','Cellnex Telecom','ES0105066007'],['COL','Colonial','ES0139140174'],['ELE','Endesa','ES0130670112'],['ENG','Enagás','ES0130960018'],['FDR','Fluidra','ES0137650018'],['FER','Ferrovial','','Acción','Ferrovial SE'],['GRF','Grifols','ES0171996087'],['IAG','International Airlines Group','ES0177542018','Acción','Iberia British Airways'],['IDR','Indra','ES0118594417'],['LOG','Logista','ES0105027009'],['MRL','Merlin Properties','ES0105025003'],['MTS','ArcelorMittal','LU1598757687'],['NTGY','Naturgy','ES0116870314'],['PUIG','Puig Brands','ES0105777017'],['RED','Redeia','ES0173093024','Acción','Red Eléctrica'],['ROVI','Laboratorios Rovi','ES0157261019'],['SCYR','Sacyr','ES0182870214'],['SLR','Solaria','ES0165386014']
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
add('ETR',[['VWCE','Vanguard FTSE All-World UCITS ETF (Acc)','IE00BK5BQT80','ETF','Vanguard All World'],['EUNL','iShares Core MSCI World UCITS ETF','IE00B4L5Y983','ETF','MSCI World iShares'],['SXR8','iShares Core S&P 500 UCITS ETF','IE00B5BMR087','ETF','SP500 S&P 500'],['IS3N','iShares Core MSCI Emerging Markets IMI UCITS ETF','IE00BKM4GZ66','ETF','Emergentes Emerging Markets'],['SAP','SAP'],['SIE','Siemens'],['ALV','Allianz'],['DTE','Deutsche Telekom'],['BMW','BMW'],['MBG','Mercedes-Benz Group'],['RHM','Rheinmetall']]);
add('EPA',[['MC','LVMH'],['AIR','Airbus'],['OR','L’Oréal'],['TTE','TotalEnergies'],['BNP','BNP Paribas'],['SU','Schneider Electric'],['SAN','Sanofi']]);
add('AMS',[['ASML','ASML Holding'],['INGA','ING Groep']]);
add('LON',[['VWRP','Vanguard FTSE All-World UCITS ETF (Acc)','IE00BK5BQT80','ETF','Vanguard All World GBP'],['VWRL','Vanguard FTSE All-World UCITS ETF (Dist)','IE00B3RBWM25','ETF','Vanguard All World'],['IWDA','iShares Core MSCI World UCITS ETF','IE00B4L5Y983','ETF','MSCI World'],['CSPX','iShares Core S&P 500 UCITS ETF','IE00B5BMR087','ETF','SP500 S&P 500']]);
/* European reference listings, supplemented by live identifier search (not live quotes). */
add('FRA',[['SAP','SAP'],['SIE','Siemens'],['ALV','Allianz'],['DTE','Deutsche Telekom'],['BMW','BMW'],['BAS','BASF'],['BAYN','Bayer']]);
add('ETR',[["ADS","Adidas"],["AIR","Airbus"],["BAS","BASF"],["BAYN","Bayer"],["BEI","Beiersdorf"],["CBK","Commerzbank"],["CON","Continental"],["DB1","Deutsche Börse"],["DBK","Deutsche Bank"],["DHL","DHL Group"],["DTG","Daimler Truck"],["EOAN","E.ON"],["FRE","Fresenius"],["HEN3","Henkel preferente"],["HEI","Heidelberg Materials"],["HNR1","Hannover Rück"],["IFX","Infineon Technologies"],["MRK","Merck KGaA"],["MTX","MTU Aero Engines"],["MUV2","Munich Re"],["P911","Porsche AG preferente"],["PAH3","Porsche Automobil Holding preferente"],["QIA","Qiagen"],["RWE","RWE"],["SRT3","Sartorius preferente"],["SHL","Siemens Healthineers"],["ENR","Siemens Energy"],["SY1","Symrise"],["VNA","Vonovia"],["VOW3","Volkswagen preferente"],["ZAL","Zalando"],["HAG","Hensoldt"],["NEM","Nemetschek"],["FNTN","Freenet"],["EVK","Evonik Industries"],["LHA","Lufthansa"]]);
add('EPA',[["AI","Air Liquide"],["ACA","Crédit Agricole"],["AC","Accor"],["ADP","Groupe ADP"],["ALO","Alstom"],["ATO","Atos"],["BN","Danone"],["CA","Carrefour"],["CAP","Capgemini"],["CS","AXA"],["DG","Vinci"],["DSY","Dassault Systèmes"],["EDEN","Edenred"],["EL","EssilorLuxottica"],["EN","Bouygues"],["ENGI","Engie"],["ERF","Eurofins Scientific"],["GLE","Société Générale"],["HO","Thales"],["KER","Kering"],["LR","Legrand"],["ML","Michelin"],["MT","ArcelorMittal"],["ORA","Orange"],["PUB","Publicis Groupe"],["RI","Pernod Ricard"],["RMS","Hermès International"],["RNO","Renault"],["SAF","Safran"],["SGO","Saint-Gobain"],["STMPA","STMicroelectronics"],["TEP","Teleperformance"],["URW","Unibail-Rodamco-Westfield"],["VIE","Veolia"],["VIV","Vivendi"],["WLN","Worldline"]]);
add('BIT',[["A2A","A2A"],["AMP","Amplifon"],["AZM","Azimut Holding"],["BAMI","Banco BPM"],["BPE","BPER Banca"],["BZU","Buzzi"],["CPR","Campari"],["DIA","DiaSorin"],["ENEL","Enel"],["ENI","Eni"],["ERG","ERG"],["FBK","FinecoBank"],["G","Generali"],["HER","Hera"],["INW","Infrastrutture Wireless Italiane"],["IP","Interpump Group"],["ISP","Intesa Sanpaolo"],["IG","Italgas"],["IVG","Iveco Group"],["LDO","Leonardo"],["MB","Mediobanca"],["MONC","Moncler"],["NEXI","Nexi"],["PIRC","Pirelli"],["PST","Poste Italiane"],["PRY","Prysmian"],["RACE","Ferrari"],["REC","Recordati"],["SPM","Saipem"],["SRG","Snam"],["STLAM","Stellantis"],["STM","STMicroelectronics"],["TIT","Telecom Italia"],["TEN","Tenaris"],["TRN","Terna"],["UCG","UniCredit"],["UNI","Unipol"],["BC","Brunello Cucinelli"]]);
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
const knownIsins={"ETR:SAP":"DE0007164600","ETR:SIE":"DE0007236101","ETR:ALV":"DE0008404005","ETR:BMW":"DE0005190003","ETR:MBG":"DE0007100000","EPA:MC":"FR0000121014","EPA:OR":"FR0000120321","EPA:SAN":"FR0000120578","EPA:BNP":"FR0000131104","EPA:TTE":"FR0000120271","BIT:ENI":"IT0003132476","BIT:ENEL":"IT0003128367","BIT:ISP":"IT0000072618","BIT:UCG":"IT0005239360","BIT:RACE":"NL0011585146","AMS:ASML":"NL0010273215","CPH:NOVO-B":"DK0062498333","SWX:NESN":"CH0038863350","EPA:AIR":"NL0000235190"};
for(const x of arr)if(!x.isin&&knownIsins[x.googleSymbol])x.isin=knownIsins[x.googleSymbol];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const bySymbol=s=>s?arr.find(x=>x.googleSymbol===s)||null:null;
// Explicitly separate commodity exposure from shares or sector funds of producers.
const typeOptions=()=>[{value:'',label:'Todos los activos'},{value:'Acción',label:'Acciones'},{value:'ETF',label:'ETF'},{value:'ETC',label:'ETC'},{value:'ETN',label:'ETN'},{value:'commodity',label:'Materias primas'}];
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
 return q.split(' ').every(w=>['etf','etc','etn'].includes(w)?norm(x.type)===w:hay.includes(w));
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
