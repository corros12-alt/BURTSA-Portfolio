#include "platform.h"
typedef void* HANDLE;typedef uint32_t DWORD;typedef int BOOL;typedef unsigned short WCHAR;typedef const WCHAR* LPCWSTR;typedef uintptr_t ULONG_PTR;
#define IMP(ret,name,...) extern ret (*imp_##name)(__VA_ARGS__)
IMP(void,ExitProcess,DWORD);IMP(HANDLE,GetProcessHeap,void);IMP(void*,HeapAlloc,HANDLE,DWORD,size_t);IMP(void*,HeapReAlloc,HANDLE,DWORD,void*,size_t);IMP(BOOL,HeapFree,HANDLE,DWORD,void*);IMP(uint64_t,GetTickCount64,void);IMP(void,Sleep,DWORD);IMP(DWORD,GetEnvironmentVariableW,LPCWSTR,WCHAR*,DWORD);
IMP(BOOL,CreateDirectoryW,LPCWSTR,void*);IMP(DWORD,GetLastError,void);IMP(DWORD,GetFileAttributesW,LPCWSTR);IMP(HANDLE,CreateFileW,LPCWSTR,DWORD,DWORD,void*,DWORD,DWORD,HANDLE);IMP(BOOL,GetFileSizeEx,HANDLE,int64_t*);IMP(BOOL,ReadFile,HANDLE,void*,DWORD,DWORD*,void*);IMP(BOOL,WriteFile,HANDLE,const void*,DWORD,DWORD*,void*);IMP(BOOL,FlushFileBuffers,HANDLE);IMP(BOOL,CloseHandle,HANDLE);IMP(BOOL,MoveFileExW,LPCWSTR,LPCWSTR,DWORD);IMP(BOOL,DeleteFileW,LPCWSTR);IMP(HANDLE,CreateThread,void*,size_t,DWORD(*)(void*),void*,DWORD,DWORD*);
IMP(int,MessageBoxW,HANDLE,LPCWSTR,LPCWSTR,unsigned);IMP(ULONG_PTR,ShellExecuteW,HANDLE,LPCWSTR,LPCWSTR,LPCWSTR,LPCWSTR,int);
IMP(int,WSAStartup,unsigned short,void*);IMP(sock_t,socket,int,int,int);IMP(int,bind,sock_t,const void*,int);IMP(int,listen,sock_t,int);IMP(sock_t,accept,sock_t,void*,void*);IMP(int,recv,sock_t,char*,int,int);IMP(int,send,sock_t,const char*,int,int);IMP(int,closesocket,sock_t);IMP(int,setsockopt,sock_t,int,int,const char*,int);IMP(int,WSAPoll,void*,unsigned long,int);
IMP(HANDLE,WinHttpOpen,LPCWSTR,DWORD,LPCWSTR,LPCWSTR,DWORD);IMP(HANDLE,WinHttpConnect,HANDLE,LPCWSTR,unsigned short,DWORD);IMP(HANDLE,WinHttpOpenRequest,HANDLE,LPCWSTR,LPCWSTR,LPCWSTR,LPCWSTR,const LPCWSTR*,DWORD);IMP(BOOL,WinHttpSetTimeouts,HANDLE,int,int,int,int);IMP(BOOL,WinHttpSetOption,HANDLE,DWORD,void*,DWORD);IMP(BOOL,WinHttpSendRequest,HANDLE,LPCWSTR,DWORD,void*,DWORD,DWORD,ULONG_PTR);IMP(BOOL,WinHttpReceiveResponse,HANDLE,void*);IMP(BOOL,WinHttpQueryHeaders,HANDLE,DWORD,LPCWSTR,void*,DWORD*,DWORD*);IMP(BOOL,WinHttpReadData,HANDLE,void*,DWORD,DWORD*);IMP(BOOL,WinHttpCloseHandle,HANDLE);
#define W(s) ((const WCHAR*)L##s)
#define INVALID_HANDLE ((HANDLE)(uintptr_t)-1)
static HANDLE heap;
static WCHAR folder[1400],state_file[1500],temp_file[1500],browser_dir[1500];
static size_t wlen(const WCHAR*s){size_t n=0;while(s[n])n++;return n;}
static unsigned slen(const char*s){unsigned n=0;while(s[n])n++;return n;}
static int wadd(WCHAR*d,size_t cap,const WCHAR*s){size_t n=wlen(d),m=wlen(s);if(n+m>=cap)return 0;for(size_t i=0;i<=m;i++)d[n+i]=s[i];return 1;}
static int wcopy(WCHAR*d,size_t cap,const WCHAR*s){d[0]=0;return wadd(d,cap,s);}
static int widen(WCHAR*d,size_t cap,const char*s){size_t i=0;for(;s[i]&&i+1<cap;i++)d[i]=(unsigned char)s[i];d[i]=0;return !s[i];}
static void narrow(char*d,size_t cap,const WCHAR*s){size_t i=0;for(;s[i]&&s[i]<128&&i+1<cap;i++)d[i]=(char)s[i];d[i]=0;if(s[i])d[0]=0;}
void *memcpy(void*d,const void*s,size_t n){unsigned char*a=d;const unsigned char*b=s;while(n--)*a++=*b++;return d;}
void *memmove(void*d,const void*s,size_t n){unsigned char*a=d;const unsigned char*b=s;if(a<b){while(n--)*a++=*b++;}else if(a>b){while(n){n--;a[n]=b[n];}}return d;}
void *memset(void*d,int x,size_t n){unsigned char*a=d;while(n--)*a++=(unsigned char)x;return d;}
void *allocate(size_t n){return imp_HeapAlloc(heap,0,n?n:1);}
void *resize_mem(void*p,size_t n){return p?imp_HeapReAlloc(heap,0,p,n?n:1):allocate(n);}
void deallocate(void*p){if(p)imp_HeapFree(heap,0,p);}
uint64_t clock_ms(void){return imp_GetTickCount64();}
void sleep_ms(unsigned ms){imp_Sleep(ms);}
void show_error(const char*msg){WCHAR w[512];widen(w,512,msg);imp_MessageBoxW(0,w,W("BURTSA Portfolio"),0x30);}
static int exists(const WCHAR*p){return imp_GetFileAttributesW(p)!=0xffffffffu;}
int init_platform(void){
 heap=imp_GetProcessHeap();if(!heap)return 0;DWORD n=imp_GetEnvironmentVariableW(W("LOCALAPPDATA"),folder,1400);if(!n||n>=1400)return 0;
 if(!wadd(folder,1400,W("\\BURTSA Portfolio")))return 0;if(!imp_CreateDirectoryW(folder,0)&&imp_GetLastError()!=183)return 0;
 if(!wcopy(state_file,1500,folder)||!wadd(state_file,1500,W("\\cartera.json"))||!wcopy(temp_file,1500,folder)||!wadd(temp_file,1500,W("\\cartera.tmp"))||!wcopy(browser_dir,1500,folder)||!wadd(browser_dir,1500,W("\\Browser")))return 0;
 unsigned char ws[512];return imp_WSAStartup(0x0202,ws)==0;
}
typedef struct {uint16_t family,port;uint32_t addr;unsigned char zero[8];} SockAddr;
typedef struct {sock_t fd;short events,revents;} PollFD;
sock_t listen_local(void){
 sock_t s=imp_socket(2,1,6);if(s==BAD_SOCK)return s;
 int one=1; // Exclusive loopback bind; do not allow another process to reuse the port.
 imp_setsockopt(s,0xffff,(int)0xfffffffb,(const char*)&one,4);
 SockAddr a={2,(uint16_t)((PORT>>8)|((PORT&255)<<8)),0x0100007f,{0}};
 if(imp_bind(s,&a,sizeof a)!=0||imp_listen(s,32)!=0){imp_closesocket(s);return BAD_SOCK;}return s;
}
sock_t accept_socket(sock_t s){sock_t c=imp_accept(s,0,0);if(c!=BAD_SOCK){DWORD ms=15000;imp_setsockopt(c,0xffff,0x1006,(char*)&ms,4);imp_setsockopt(c,0xffff,0x1005,(char*)&ms,4);}return c;}
int wait_socket(sock_t s,int ms){PollFD p={s,0x0100,0};return imp_WSAPoll(&p,1,ms);}
int read_socket(sock_t s,void*b,int n){return imp_recv(s,b,n,0);}
int write_socket(sock_t s,const void*b,int n){return imp_send(s,b,n,0);}
void close_socket(sock_t s){imp_closesocket(s);}
typedef struct {void(*fn)(void*);void*arg;} Task;
static DWORD dispatch(void*arg){Task*t=arg;void(*fn)(void*)=t->fn;void*v=t->arg;deallocate(t);fn(v);return 0;}
int thread_start(void(*fn)(void*),void*arg){Task*t=allocate(sizeof(Task));if(!t)return 0;t->fn=fn;t->arg=arg;HANDLE h=imp_CreateThread(0,0,dispatch,t,0,0);if(!h){deallocate(t);return 0;}imp_CloseHandle(h);return 1;}
static int load_file(const WCHAR*name,unsigned char**out,size_t*len){
 HANDLE h=imp_CreateFileW(name,0x80000000u,1|2|4,0,3,0x80,0);if(h==INVALID_HANDLE)return imp_GetLastError()==2?0:-1;
 int64_t n;if(!imp_GetFileSizeEx(h,&n)||n<2||n>BODY_MAX){imp_CloseHandle(h);return -1;}unsigned char*p=allocate((size_t)n);if(!p){imp_CloseHandle(h);return -1;}DWORD read=0;BOOL ok=imp_ReadFile(h,p,(DWORD)n,&read,0);imp_CloseHandle(h);if(!ok||read!=(DWORD)n){deallocate(p);return -1;}*out=p;*len=(size_t)n;return 1;
}
int load_state(unsigned char**out,size_t*len){return load_file(state_file,out,len);}
static int save_file(const WCHAR*tmp,const WCHAR*dest,const unsigned char*body,size_t len,int verify){
 HANDLE h=imp_CreateFileW(tmp,0x40000000u,0,0,2,0x80,0);if(h==INVALID_HANDLE)return 0;DWORD written=0;BOOL ok=imp_WriteFile(h,body,(DWORD)len,&written,0);ok=ok&&written==len&&imp_FlushFileBuffers(h);imp_CloseHandle(h);if(!ok){imp_DeleteFileW(tmp);return 0;}
 if(verify){unsigned char*p=0;size_t n=0;ok=load_file(tmp,&p,&n)==1&&n==len;if(ok)for(size_t i=0;i<n;i++)if(p[i]!=body[i]){ok=0;break;}deallocate(p);if(!ok){imp_DeleteFileW(tmp);return 0;}}
 if(!imp_MoveFileExW(tmp,dest,1|8)){imp_DeleteFileW(tmp);return 0;}return 1;
}
int save_state(const unsigned char*body,size_t len){return save_file(temp_file,state_file,body,len,0);}
int save_update_backup(const unsigned char*body,size_t len){
 WCHAR tmp[1500],dest[1500];
 if(!wcopy(tmp,1500,folder)||!wadd(tmp,1500,W("\\cartera-preactualizacion.tmp"))||!wcopy(dest,1500,folder)||!wadd(dest,1500,W("\\cartera-preactualizacion-2.17.0.json")))return 0;
 return save_file(tmp,dest,body,len,1);
}
static int edge_path(WCHAR*out,size_t cap,LPCWSTR env){DWORD n=imp_GetEnvironmentVariableW(env,out,(DWORD)cap);if(!n||n>=cap)return 0;return wadd(out,cap,W("\\Microsoft\\Edge\\Application\\msedge.exe"))&&exists(out);}
int open_app(void){
 WCHAR exe[1500],params[3500];int edge=edge_path(exe,1500,W("ProgramFiles(x86)"))||edge_path(exe,1500,W("ProgramFiles"))||edge_path(exe,1500,W("LOCALAPPDATA"));
 if(edge){wcopy(params,3500,W("--app=http://127.0.0.1:38641/ --no-first-run --user-data-dir=\""));if(!wadd(params,3500,browser_dir)||!wadd(params,3500,W("\"")))return 0;ULONG_PTR r=imp_ShellExecuteW(0,W("open"),exe,params,folder,1);if(r>32)return 1;}
 return imp_ShellExecuteW(0,W("open"),W("http://127.0.0.1:38641/"),0,folder,1)>32;
}
void open_data_folder(void){imp_ShellExecuteW(0,W("open"),folder,0,0,1);}
int https_relay(const char*host,const char*path,const char*method,const char*type,const char*accept,const unsigned char*body,size_t len,Relay*out){
 WCHAR whost[120],wpath[4096],wmethod[12],headers[128],location[4096];HANDLE session=0,conn=0,req=0;int success=0;
 if(!widen(whost,120,host)||!widen(wpath,4096,path)||!widen(wmethod,12,method))return 0;
 session=imp_WinHttpOpen(W("BURTSA Portfolio Desktop/2.17.0"),4,0,0,0);if(!session)goto done;
 if(!imp_WinHttpSetTimeouts(session,6000,6000,15000,35000))goto done;
 conn=imp_WinHttpConnect(session,whost,443,0);if(!conn)goto done;
 req=imp_WinHttpOpenRequest(conn,wmethod,wpath,0,0,0,0x00800000u);if(!req)goto done;
 DWORD flags=1|2|4;if(!imp_WinHttpSetOption(req,63,&flags,sizeof flags))goto done;
 WCHAR waccept[80];if(!widen(waccept,80,accept)||!wcopy(headers,128,W("Accept: "))||!wadd(headers,128,waccept)||!wadd(headers,128,W("\r\n")))goto done;if(len){if(!wadd(headers,128,W("Content-Type: ")))goto done;WCHAR wtype[80];if(!widen(wtype,80,type)||!wadd(headers,128,wtype)||!wadd(headers,128,W("\r\n")))goto done;}
 if(!imp_WinHttpSendRequest(req,headers,(DWORD)-1,(void*)body,(DWORD)len,(DWORD)len,0)||!imp_WinHttpReceiveResponse(req,0))goto done;
 DWORD code=0,size=sizeof code;if(!imp_WinHttpQueryHeaders(req,19|0x20000000u,0,&code,&size,0)||code<100||code>599)goto done;out->status=(int)code;
 if(code>=300&&code<400){size=sizeof location;if(imp_WinHttpQueryHeaders(req,33,0,location,&size,0)){location[4095]=0;narrow(out->location,sizeof out->location,location);}}
 out->body=allocate(RELAY_MAX+1);if(!out->body)goto done;
 size_t count=0;for(;;){DWORD got=0,n=(DWORD)((RELAY_MAX+1-count)>16384?16384:(RELAY_MAX+1-count));if(!n||!imp_WinHttpReadData(req,out->body+count,n,&got))goto done;if(!got)break;count+=got;if(count>RELAY_MAX)goto done;}
 out->len=count;success=1;
 done:if(!success){deallocate(out->body);out->body=0;}if(req)imp_WinHttpCloseHandle(req);if(conn)imp_WinHttpCloseHandle(conn);if(session)imp_WinHttpCloseHandle(session);return success;
}
extern int burtsa_main(int no_launch);
void entry(void){int code=burtsa_main(0);imp_ExitProcess((DWORD)code);}
