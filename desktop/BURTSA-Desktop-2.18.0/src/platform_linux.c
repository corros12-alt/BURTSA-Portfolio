/* Development and verification backend: same server and web assets, Linux sockets and TLS. */
#define _POSIX_C_SOURCE 200809L
#include "platform.h"
#include <arpa/inet.h>
#include <sys/socket.h>
#include <sys/types.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <netinet/in.h>
#include <poll.h>
#include <pthread.h>
#include <unistd.h>
#include <fcntl.h>
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <time.h>
#include <curl/curl.h>
static char file[4096],temp[4096],backup_file[4096],backup_temp[4096];
void*allocate(size_t n){return malloc(n?n:1);}void*resize_mem(void*p,size_t n){return realloc(p,n?n:1);}void deallocate(void*p){free(p);}
uint64_t clock_ms(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return (uint64_t)t.tv_sec*1000u+t.tv_nsec/1000000u;}
void sleep_ms(unsigned ms){struct timespec t={ms/1000,(ms%1000)*1000000L};nanosleep(&t,0);}
int init_platform(void){const char*p=getenv("BURTSA_TEST_DATA");if(!p)p="/tmp/burtsa-desktop-test";if(strlen(p)>3950)return 0;if(mkdir(p,0700)&&errno!=EEXIST)return 0;snprintf(file,sizeof file,"%s/cartera.json",p);snprintf(temp,sizeof temp,"%s/cartera.tmp",p);snprintf(backup_file,sizeof backup_file,"%s/cartera-preactualizacion-2.18.0.json",p);snprintf(backup_temp,sizeof backup_temp,"%s/cartera-preactualizacion.tmp",p);return curl_global_init(CURL_GLOBAL_DEFAULT)==0;}
sock_t listen_local(void){int fd=socket(AF_INET,SOCK_STREAM,0);if(fd<0)return BAD_SOCK;int one=1;setsockopt(fd,SOL_SOCKET,SO_REUSEADDR,&one,sizeof one);struct sockaddr_in a={0};a.sin_family=AF_INET;a.sin_port=htons(PORT);a.sin_addr.s_addr=htonl(INADDR_LOOPBACK);if(bind(fd,(void*)&a,sizeof a)||listen(fd,32)){close(fd);return BAD_SOCK;}return (sock_t)fd;}
sock_t accept_socket(sock_t s){int fd=accept((int)s,0,0);if(fd<0)return BAD_SOCK;struct timeval t={15,0};setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&t,sizeof t);setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&t,sizeof t);return (sock_t)fd;}
int wait_socket(sock_t s,int ms){struct pollfd p={(int)s,POLLIN,0};return poll(&p,1,ms);}
int read_socket(sock_t s,void*b,int n){return recv((int)s,b,n,0);}int write_socket(sock_t s,const void*b,int n){return send((int)s,b,n,MSG_NOSIGNAL);}void close_socket(sock_t s){close((int)s);}
typedef struct{void(*fn)(void*);void*arg;} Task;
static void*dispatch(void*v){Task*t=v;void(*fn)(void*)=t->fn;void*a=t->arg;free(t);fn(a);return 0;}
int thread_start(void(*fn)(void*),void*a){Task*t=malloc(sizeof *t);if(!t)return 0;t->fn=fn;t->arg=a;pthread_t p;if(pthread_create(&p,0,dispatch,t)){free(t);return 0;}pthread_detach(p);return 1;}
static int load_file(const char*name,unsigned char**out,size_t*len){FILE*f=fopen(name,"rb");if(!f)return errno==ENOENT?0:-1;if(fseek(f,0,SEEK_END)){fclose(f);return -1;}long n=ftell(f);if(n<2||n>BODY_MAX){fclose(f);return -1;}rewind(f);unsigned char*b=malloc(n);if(!b){fclose(f);return -1;}size_t got=fread(b,1,n,f);fclose(f);if(got!=(size_t)n){free(b);return -1;}*out=b;*len=n;return 1;}
int load_state(unsigned char**out,size_t*len){return load_file(file,out,len);}
static int save_file(const char*tmp,const char*dest,const unsigned char*b,size_t n,int verify){FILE*f=fopen(tmp,"wb");if(!f)return 0;int ok=fwrite(b,1,n,f)==n&&fflush(f)==0&&fsync(fileno(f))==0;if(fclose(f))ok=0;if(ok&&verify){unsigned char*p=NULL;size_t len=0;ok=load_file(tmp,&p,&len)==1&&len==n&&!memcmp(p,b,n);free(p);}if(!ok){unlink(tmp);return 0;}if(rename(tmp,dest)){unlink(tmp);return 0;}return 1;}
int save_state(const unsigned char*b,size_t n){return save_file(temp,file,b,n,0);}
int save_update_backup(const unsigned char*b,size_t n){return save_file(backup_temp,backup_file,b,n,1);}
int open_app(void){puts("Development server at " ORIGIN);return 1;}void open_data_folder(void){}void show_error(const char*msg){fprintf(stderr,"%s\n",msg);}
static size_t curl_body(char*p,size_t size,size_t nmemb,void*v){Relay*r=v;size_t n=size*nmemb;if(n>RELAY_MAX-r->len)return 0;memcpy(r->body+r->len,p,n);r->len+=n;return n;}
static size_t curl_header(char*p,size_t size,size_t nmemb,void*v){Relay*r=v;size_t n=size*nmemb;if(n>10&&!strncasecmp(p,"Location:",9)){size_t begin=9;while(begin<n&&p[begin]==' ')begin++;while(n>begin&&(p[n-1]=='\r'||p[n-1]=='\n'))n--;if(n-begin<sizeof r->location){memcpy(r->location,p+begin,n-begin);r->location[n-begin]=0;}}return size*nmemb;}
int https_relay(const char*h,const char*p,const char*m,const char*t,const char*a,const unsigned char*b,size_t n,Relay*r){
 // Fixtures are a Linux test-only path, not packaged into the Windows build.
 if(getenv("BURTSA_TEST_RELAY")){
 char dated[512],day[16];time_t now=time(0);struct tm utc;gmtime_r(&now,&utc);strftime(day,sizeof day,"%Y-%m-%d",&utc);
 const char*data="{\"quotes\":[{\"symbol\":\"BME:BBVA\",\"price\":20.34,\"currency\":\"EUR\",\"delay\":15}],\"syncVersion\":2,\"added\":[]}";
 r->status=200;
 if(!strcmp(h,"script.google.com")){
  r->status=302;strcpy(r->location,strstr(p,"fixture_backup")?"https://script.googleusercontent.com/macros/echo?fixture=backup":"https://script.googleusercontent.com/macros/echo?fixture=quotes");data="";
 }else if(!strcmp(h,"script.googleusercontent.com")&&strstr(p,"fixture=backup")){
  data="{\"ok\":true,\"version\":2,\"folderId\":\"fixture-folder-123456\"}";
 }else if(!strcmp(h,"api.github.com")){data="[]";
 }else if(!strcmp(h,"api.frankfurter.dev")){
  data="{\"base\":\"USD\",\"date\":\"2026-12-17\",\"rates\":{\"EUR\":0.92}}";
 }else if(!strcmp(h,"eodhd.com")){
  if(!strncmp(p,"/api/eod/",9)){snprintf(dated,sizeof dated,"[{\"date\":\"%s\",\"close\":66.58,\"adjusted_close\":55}]",day);data=dated;}
  else if(!strncmp(p,"/api/div/",9))data="[{\"date\":\"2026-12-10\",\"paymentDate\":\"2026-12-17\",\"currency\":\"EUR\",\"unadjustedValue\":0.5}]";
  else data="[{\"Code\":\"PPFB\",\"Exchange\":\"XETRA\",\"Name\":\"iShares Physical Gold ETC\",\"Type\":\"ETF\",\"Currency\":\"EUR\",\"ISIN\":\"IE00B4ND3602\",\"previousClose\":66.58,\"previousCloseDate\":\"2026-12-17\"}]";
 }else if(!strcmp(h,"api.openfigi.com")){
  data=strstr(p,"mapping")?"[{\"data\":[{\"ticker\":\"PPFB\",\"name\":\"iShares Physical Gold ETC\",\"marketSector\":\"Equity\",\"securityType\":\"ETP\",\"securityType2\":\"ETF\",\"exchCode\":\"GY\"}]}]":"{\"data\":[]}";
 }else if(!strcmp(h,"www.nasdaqtrader.com")){
  data=strstr(p,"nasdaqlisted")?"Symbol|Security Name|Market Category|Test Issue|Financial Status|Round Lot Size|ETF|NextShares\nAAPL|Apple Inc. - Common Stock|Q|N|N|100|N|N\n":"ACT Symbol|Security Name|Exchange|CQS Symbol|ETF|Round Lot Size|Test Issue|NASDAQ Symbol\nBABA|Alibaba Group Holding Limited American Depositary Shares|N|BABA|N|100|N|BABA\n";
 }else if(!strcmp(h,"data-api.ecb.europa.eu")){
  data="CURRENCY,CURRENCY_DENOM,TIME_PERIOD,OBS_VALUE\nUSD,EUR,2026-12-17,1.10\n";
 }
 r->len=strlen(data);r->body=malloc(r->len+1);if(!r->body)return 0;memcpy(r->body,data,r->len);return 1;}
 char url[4300],content[128],accept[100];snprintf(accept,sizeof accept,"Accept: %s",a);snprintf(url,sizeof url,"https://%s%s",h,p);snprintf(content,sizeof content,"Content-Type: %s",t);CURL*c=curl_easy_init();if(!c)return 0;r->body=malloc(RELAY_MAX+1);if(!r->body){curl_easy_cleanup(c);return 0;}struct curl_slist*headers=0;headers=curl_slist_append(headers,accept);if(n)headers=curl_slist_append(headers,content);curl_easy_setopt(c,CURLOPT_URL,url);curl_easy_setopt(c,CURLOPT_USERAGENT,"BURTSA Portfolio Desktop/2.18.0");curl_easy_setopt(c,CURLOPT_PROTOCOLS_STR,"https");curl_easy_setopt(c,CURLOPT_FOLLOWLOCATION,0L);curl_easy_setopt(c,CURLOPT_CONNECTTIMEOUT_MS,6000L);curl_easy_setopt(c,CURLOPT_TIMEOUT_MS,35000L);curl_easy_setopt(c,CURLOPT_HTTPHEADER,headers);curl_easy_setopt(c,CURLOPT_WRITEFUNCTION,curl_body);curl_easy_setopt(c,CURLOPT_WRITEDATA,r);curl_easy_setopt(c,CURLOPT_HEADERFUNCTION,curl_header);curl_easy_setopt(c,CURLOPT_HEADERDATA,r);if(!strcmp(m,"POST")){curl_easy_setopt(c,CURLOPT_POST,1L);curl_easy_setopt(c,CURLOPT_POSTFIELDS,b);curl_easy_setopt(c,CURLOPT_POSTFIELDSIZE_LARGE,(curl_off_t)n);}CURLcode code=curl_easy_perform(c);long status=0;curl_easy_getinfo(c,CURLINFO_RESPONSE_CODE,&status);r->status=(int)status;curl_slist_free_all(headers);curl_easy_cleanup(c);if(code!=CURLE_OK){free(r->body);r->body=0;return 0;}return 1;
}
extern int burtsa_main(int);
int main(void){return burtsa_main(1);}
