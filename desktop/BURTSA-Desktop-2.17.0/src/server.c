#include "platform.h"
#include "assets.h"
#define HDR_MAX 16384
#define MAX_CLIENTS 24
static volatile int running=1,active=0,write_lock=0;
static uint64_t last_activity;
static sock_t listener=BAD_SOCK;
typedef struct {char method[12],path[300],host[100],origin[150],request[40],target[4096],verb[12],type[80],accept[80],content[100];size_t length;int has_length;} Request;
static size_t slen(const char *s){size_t n=0;while(s[n])n++;return n;}
static int eq(const char *a,const char *b){while(*a&&*a==*b){a++;b++;}return *a==*b;}
static int starts(const char *s,const char *p){while(*p){if(*s++!=*p++)return 0;}return 1;}
static char lower(char c){return c>='A'&&c<='Z'?c+32:c;}
static int ieq(const char *a,const char *b){while(*a&&lower(*a)==lower(*b)){a++;b++;}return lower(*a)==lower(*b);}
static void copy(void *d,const void *s,size_t n){unsigned char *a=d;const unsigned char*b=s;while(n--)*a++=*b++;}
static void zero(void *d,size_t n){unsigned char*a=d;while(n--)*a++=0;}
static int assign(char *dst,size_t cap,const char *src){size_t n=slen(src);if(n>=cap)return 0;copy(dst,src,n+1);return 1;}
static const char *find(const char *s,char c){while(*s){if(*s==c)return s;s++;}return 0;}
static int contains(const char *s,const char *part){for(;*s;s++)if(starts(s,part))return 1;return 0;}
static int append(char *dst,size_t cap,const char *src){size_t n=slen(dst),m=slen(src);if(n+m>=cap)return 0;copy(dst+n,src,m+1);return 1;}
static void decimal(size_t n,char *out){char b[32];int i=0;do{b[i++]=(char)('0'+n%10);n/=10;}while(n);int j=0;while(i)out[j++]=b[--i];out[j]=0;}
static const char *reason(int s){switch(s){case 200:return "OK";case 400:return "Bad Request";case 403:return "Forbidden";case 404:return "Not Found";case 405:return "Method Not Allowed";case 413:return "Content Too Large";case 415:return "Unsupported Media Type";case 500:return "Internal Server Error";case 502:return "Bad Gateway";case 503:return "Service Unavailable";default:return "Error";}}
static int send_all(sock_t s,const unsigned char *p,size_t n){while(n){int count=n>65536?65536:(int)n;int w=write_socket(s,p,count);if(w<=0)return 0;p+=w;n-=w;}return 1;}
static void reply(sock_t s,int status,const char *type,const unsigned char *p,size_t n,const char *extra,int head){
 char h[8192],num[32];h[0]=0;append(h,sizeof h,"HTTP/1.1 ");decimal(status,num);append(h,sizeof h,num);append(h,sizeof h," ");append(h,sizeof h,reason(status));append(h,sizeof h,"\r\nContent-Type: ");append(h,sizeof h,type);append(h,sizeof h,"\r\nContent-Length: ");decimal(n,num);append(h,sizeof h,num);append(h,sizeof h,"\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\nCross-Origin-Resource-Policy: same-origin\r\nContent-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://script.google.com https://script.googleusercontent.com https://api.openfigi.com https://eodhd.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'\r\n");if(extra)append(h,sizeof h,extra);append(h,sizeof h,"\r\n");
 if(send_all(s,(const unsigned char*)h,slen(h))&&!head&&n)send_all(s,p,n);
}
static void json_error(sock_t s,int status,const char *msg){reply(s,status,"application/json; charset=utf-8",(const unsigned char*)msg,slen(msg),0,0);}
static int parse_len(const char *s,size_t *n){size_t v=0;if(!*s)return 0;while(*s){if(*s<'0'||*s>'9'||v>BODY_MAX)return 0;v=v*10+(unsigned)(*s++-'0');}if(v>BODY_MAX)return 0;*n=v;return 1;}
static int parse_request(char *h,Request *r){
 char *line=h,*end=(char*)find(line,'\r');if(!end||end[1]!='\n')return 0;*end=0;char *sp=(char*)find(line,' ');if(!sp)return 0;*sp=0;char *sp2=(char*)find(sp+1,' ');if(!sp2)return 0;*sp2=0;if(!eq(sp2+1,"HTTP/1.1")&&!eq(sp2+1,"HTTP/1.0"))return 0;
 if(!assign(r->method,sizeof r->method,line)||!assign(r->path,sizeof r->path,sp+1)||r->path[0]!='/')return 0;
 line=end+2;while(*line){end=(char*)find(line,'\r');if(!end||end[1]!='\n')return 0;if(end==line)break;*end=0;char *colon=(char*)find(line,':');if(!colon)return 0;*colon=0;char *value=colon+1;while(*value==' '||*value=='\t')value++;size_t n=slen(value);while(n&&(value[n-1]==' '||value[n-1]=='\t'))value[--n]=0;for(size_t i=0;i<n;i++)if((unsigned char)value[i]<32||(unsigned char)value[i]==127)return 0;
 #define HEADER(key,field) if(ieq(line,key)){if(r->field[0]||!assign(r->field,sizeof r->field,value))return 0;}
 HEADER("Host",host)else HEADER("Origin",origin)else HEADER("X-Burtsa-Request",request)else HEADER("X-Burtsa-Url",target)else HEADER("X-Burtsa-Method",verb)else HEADER("X-Burtsa-Type",type)else HEADER("X-Burtsa-Accept",accept)else HEADER("Content-Type",content)
 else if(ieq(line,"Content-Length")){if(r->has_length||!parse_len(value,&r->length))return 0;r->has_length=1;}else if(ieq(line,"Transfer-Encoding"))return 0;
 #undef HEADER
 line=end+2;}
 return eq(r->host,HOST);
}
static size_t header_end(const unsigned char *p,size_t n){for(size_t i=3;i<n;i++)if(p[i-3]=='\r'&&p[i-2]=='\n'&&p[i-1]=='\r'&&p[i]=='\n')return i+1;return 0;}
static int protect(const Request*r,int post){return eq(r->request,"desktop-v2.16")&&(!r->origin[0]||eq(r->origin,ORIGIN))&&(!post||(eq(r->method,"POST")&&eq(r->origin,ORIGIN)&&r->has_length));}
static int hex_ascii(const char *s){for(;*s;s++){unsigned char c=(unsigned char)*s;if(c<=32||c>=127||c=='#'||c=='\\')return 0;}return 1;}
// Permit only the exact domains and endpoints used by the shared worker.
// Reject path traversal and encoded slash/backslash/dot in the path component.
static int path_safe(const char*p){
 for(;*p&&*p!='?';p++){if(p[0]=='.'&&p[1]=='.')return 0;if(p[0]=='%'&&p[1]&&p[2]){char a=lower(p[1]),b=lower(p[2]);if((a=='2'&&(b=='e'||b=='f'))||(a=='5'&&b=='c'))return 0;}}
 return 1;
}
static int relay_target(const Request*r,char *host,size_t host_cap,char *path,size_t path_cap){
 if(!starts(r->target,"https://")||!hex_ascii(r->target))return 0;
 const char *start=r->target+8,*slash=find(start,'/');if(!slash||slash==start||(size_t)(slash-start)>=host_cap)return 0;copy(host,start,(size_t)(slash-start));host[slash-start]=0;if(!assign(path,path_cap,slash)||!path_safe(path))return 0;
 if(r->accept[0]&&!eq(r->accept,"application/json")&&!eq(r->accept,"text/plain")&&!eq(r->accept,"text/csv"))return 0;
 if(eq(host,"script.google.com")&&eq(r->verb,"POST")&&starts(path,"/macros/s/")&&!find(path,'?')){const char *id=path+10,*end=find(id,'/');if(!end||!eq(end,"/exec")||end-id<10||end-id>250)return 0;for(;id<end;id++){char c=*id;if(!((c>='a'&&c<='z')||(c>='A'&&c<='Z')||(c>='0'&&c<='9')||c=='_'||c=='-'))return 0;}return r->length<=16000000&&starts(r->type,"text/plain");}
 if(eq(host,"script.googleusercontent.com")&&eq(r->verb,"GET")&&starts(path,"/macros/echo?"))return r->length==0;
 if(eq(host,"api.openfigi.com")&&(eq(path,"/v3/search")||eq(path,"/v3/mapping"))&&eq(r->verb,"POST"))return r->length<=4096&&starts(r->type,"application/json");
 if(!eq(r->verb,"GET")||r->length)return 0;
 if(eq(host,"api.github.com")&&eq(path,"/repos/corros12-alt/BURTSA-Portfolio/releases?per_page=30")&&eq(r->accept,"application/json"))return 1;
 if(eq(host,"api.frankfurter.dev")&&starts(path,"/v1/"))return 1;
 if(eq(host,"data-api.ecb.europa.eu")&&starts(path,"/service/data/EXR/D."))return 1;
 if(eq(host,"www.nasdaqtrader.com")&&(eq(path,"/dynamic/SymDir/nasdaqlisted.txt")||eq(path,"/dynamic/SymDir/otherlisted.txt")))return 1;
 if(eq(host,"eodhd.com")&&(starts(path,"/api/search/")||starts(path,"/api/eod/")||starts(path,"/api/div/")))return 1;
 return 0;
}
static void handle(sock_t s,const Request *r,const unsigned char *body){
 int get=eq(r->method,"GET"),head=eq(r->method,"HEAD"),post=eq(r->method,"POST");
 if(starts(r->path,"/api/desktop/")){
  if(!protect(r,post)){json_error(s,403,"{\"error\":\"Acceso local no permitido.\"}");return;}
  if(eq(r->path,"/api/desktop/state")){
   if(get){unsigned char*p=0;size_t len=0;int x=load_state(&p,&len);if(x==1){reply(s,200,"application/json; charset=utf-8",p,len,0,0);deallocate(p);}else if(x==0)json_error(s,404,"{\"error\":\"No existe todavía una cartera local.\"}");else json_error(s,500,"{\"error\":\"No se puede leer la cartera local.\"}");return;}
   if(post){if(!starts(r->content,"application/json")||!body||r->length<2||body[0]!='{'||body[r->length-1]!='}'){json_error(s,400,"{\"error\":\"Cartera no válida.\"}");return;}
    while(__atomic_exchange_n(&write_lock,1,__ATOMIC_ACQUIRE))sleep_ms(10);int ok=save_state(body,r->length);__atomic_store_n(&write_lock,0,__ATOMIC_RELEASE);if(!ok)json_error(s,500,"{\"error\":\"No se pudo guardar la cartera local.\"}");else json_error(s,200,"{\"ok\":true}");return;}
  }
  if(eq(r->path,"/api/desktop/update-backup")&&post){
   if(r->length){json_error(s,400,"{\"error\":\"Solicitud de copia no válida.\"}");return;}
   while(__atomic_exchange_n(&write_lock,1,__ATOMIC_ACQUIRE))sleep_ms(10);
   unsigned char*p=0;size_t len=0;int ok=load_state(&p,&len)==1&&len>=2&&p[0]=='{'&&p[len-1]=='}'&&save_update_backup(p,len);
   deallocate(p);__atomic_store_n(&write_lock,0,__ATOMIC_RELEASE);
   if(ok)json_error(s,200,"{\"ok\":true}");else json_error(s,500,"{\"error\":\"No se pudo verificar la copia previa.\"}");return;
  }
  if(eq(r->path,"/api/desktop/relay")&&post){char host[100],path[4096],extra[4400],num[32];if(!relay_target(r,host,sizeof host,path,sizeof path)){json_error(s,403,"{\"error\":\"Destino externo no autorizado.\"}");return;}Relay x;zero(&x,sizeof x);
   if(!https_relay(host,path,r->verb,r->type,r->accept[0]?r->accept:"application/json",body,r->length,&x)){json_error(s,502,"{\"error\":\"No se pudo conectar con el proveedor desde este PC.\"}");return;}
   extra[0]=0;append(extra,sizeof extra,"X-Burtsa-Status: ");decimal((unsigned)x.status,num);append(extra,sizeof extra,num);append(extra,sizeof extra,"\r\n");
   if(x.location[0]&&hex_ascii(x.location)){append(extra,sizeof extra,"X-Burtsa-Location: ");append(extra,sizeof extra,x.location);append(extra,sizeof extra,"\r\n");}
   reply(s,200,"application/octet-stream",x.body,x.len,extra,0);deallocate(x.body);return;}
  if(eq(r->path,"/api/desktop/open-data")&&post){open_data_folder();json_error(s,200,"{\"ok\":true}");return;}
  if(eq(r->path,"/api/desktop/quit")&&post){json_error(s,200,"{\"ok\":true}");__atomic_store_n(&running,0,__ATOMIC_RELEASE);return;}
  json_error(s,404,"{\"error\":\"Ruta no disponible.\"}");return;
 }
 if(!get&&!head){json_error(s,405,"{\"error\":\"Método no permitido.\"}");return;}
 char path[300];assign(path,sizeof path,r->path);char *q=(char*)find(path,'?');if(q)*q=0;
 const unsigned char*p;size_t n;const char *type;if(asset_get(path,&p,&n,&type)){reply(s,200,type,p,n,0,head);return;}json_error(s,404,"{\"error\":\"No encontrado.\"}");
}
static void client(void *arg){
 sock_t s=(sock_t)arg;unsigned char*header=allocate(HDR_MAX+1),*body=0;Request *r=allocate(sizeof(Request));
 if(!header||!r)goto done;zero(r,sizeof(Request));size_t n=0,end=0;
 while(n<HDR_MAX){int got=read_socket(s,header+n,(int)(HDR_MAX-n));if(got<=0)goto done;n+=(unsigned)got;end=header_end(header,n);if(end)break;}
 if(!end){json_error(s,400,"{\"error\":\"Cabecera no válida.\"}");goto done;}
 // Keep any already-read request body bytes before terminating the header text.
 size_t initial=n-end;unsigned char first_byte=initial?header[end]:0;header[end]=0;
 if(!parse_request((char*)header,r)){json_error(s,400,"{\"error\":\"Solicitud local no válida.\"}");goto done;}header[end]=first_byte;
 if(r->length){body=allocate(r->length+1);if(!body){json_error(s,503,"{\"error\":\"Memoria insuficiente.\"}");goto done;}if(initial>r->length)initial=r->length;copy(body,header+end,initial);size_t pos=initial;while(pos<r->length){int got=read_socket(s,body+pos,(int)((r->length-pos)>65536?65536:r->length-pos));if(got<=0)goto done;pos+=(unsigned)got;}body[r->length]=0;}
 handle(s,r,body);
 done:deallocate(body);deallocate(header);deallocate(r);close_socket(s);__atomic_store_n(&last_activity,clock_ms(),__ATOMIC_RELAXED);__atomic_sub_fetch(&active,1,__ATOMIC_RELEASE);
}
int burtsa_main(int no_launch){
 if(!init_platform()){show_error("No se pudo preparar la carpeta de BURTSA.");return 1;}
 listener=listen_local();if(listener==BAD_SOCK){show_error("BURTSA ya se esta ejecutando o el puerto local 38641 esta ocupado. Cierra la instancia anterior y vuelve a abrir la aplicacion.");return 2;}
 if(!no_launch&&!open_app()){close_socket(listener);show_error("No se pudo abrir la ventana de BURTSA. Comprueba que tienes Microsoft Edge o un navegador instalado.");return 3;}
 __atomic_store_n(&last_activity,clock_ms(),__ATOMIC_RELAXED);
 while(__atomic_load_n(&running,__ATOMIC_ACQUIRE)){
  if(wait_socket(listener,1000)>0){sock_t s=accept_socket(listener);if(s!=BAD_SOCK){__atomic_store_n(&last_activity,clock_ms(),__ATOMIC_RELAXED);
   if(__atomic_load_n(&active,__ATOMIC_ACQUIRE)>=MAX_CLIENTS){close_socket(s);}else{__atomic_add_fetch(&active,1,__ATOMIC_RELAXED);if(!thread_start(client,(void*)s)){__atomic_sub_fetch(&active,1,__ATOMIC_RELAXED);close_socket(s);}}}}
  if(!__atomic_load_n(&active,__ATOMIC_ACQUIRE)&&clock_ms()-__atomic_load_n(&last_activity,__ATOMIC_RELAXED)>30u*60u*1000u)break;
 }
 close_socket(listener);for(int i=0;i<200&&__atomic_load_n(&active,__ATOMIC_ACQUIRE)>0;i++)sleep_ms(10);return 0;
}
