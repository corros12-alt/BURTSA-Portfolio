// Per-user installer for BURTSA. No elevation, no network, no modification of portfolio data.
#include <stddef.h>
#include <stdint.h>
typedef void* HANDLE;typedef void* HKEY;typedef uint32_t DWORD;typedef int BOOL;typedef uint16_t WCHAR;typedef const WCHAR* LPCWSTR;typedef uintptr_t ULONG_PTR;
typedef int32_t HRESULT;
typedef struct {uint32_t a;uint16_t b,c;uint8_t d[8];} GUID;
#define W(x) ((const WCHAR*)L##x)
#define IMP(ret,name,...) extern ret (*imp_##name)(__VA_ARGS__)
IMP(void,ExitProcess,DWORD);IMP(DWORD,GetEnvironmentVariableW,LPCWSTR,WCHAR*,DWORD);
IMP(BOOL,CreateDirectoryW,LPCWSTR,void*);IMP(DWORD,GetLastError,void);IMP(DWORD,GetFileAttributesW,LPCWSTR);IMP(HANDLE,CreateFileW,LPCWSTR,DWORD,DWORD,void*,DWORD,DWORD,HANDLE);IMP(BOOL,WriteFile,HANDLE,const void*,DWORD,DWORD*,void*);IMP(BOOL,FlushFileBuffers,HANDLE);IMP(BOOL,CloseHandle,HANDLE);IMP(BOOL,MoveFileExW,LPCWSTR,LPCWSTR,DWORD);IMP(BOOL,DeleteFileW,LPCWSTR);
IMP(int,MessageBoxW,HANDLE,LPCWSTR,LPCWSTR,unsigned);IMP(ULONG_PTR,ShellExecuteW,HANDLE,LPCWSTR,LPCWSTR,LPCWSTR,LPCWSTR,int);
IMP(HRESULT,CoInitializeEx,void*,DWORD);IMP(void,CoUninitialize,void);IMP(HRESULT,CoCreateInstance,const GUID*,void*,DWORD,const GUID*,void**);
IMP(HRESULT,SHGetFolderPathW,HANDLE,int,HANDLE,DWORD,WCHAR*);
IMP(long,RegCreateKeyExW,HKEY,LPCWSTR,DWORD,WCHAR*,DWORD,DWORD,void*,HKEY*,DWORD*);IMP(long,RegSetValueExW,HKEY,LPCWSTR,DWORD,DWORD,const unsigned char*,DWORD);IMP(long,RegCloseKey,HKEY);
#define INVALID_HANDLE ((HANDLE)(uintptr_t)-1)
#define HKCU ((HKEY)(uintptr_t)(int64_t)(int32_t)0x80000001u)
extern const unsigned char app_payload[],app_payload_end[],uninstall_payload[],uninstall_payload_end[];
static WCHAR base[1500],folder[1600],app[1700],uninstall[1700],tmp[1800],shortcut[1700],command[3600],icon[1800];
static size_t wlen(const WCHAR*s){size_t n=0;while(s[n])n++;return n;}
static int add(WCHAR*d,size_t cap,LPCWSTR x){size_t a=wlen(d),b=wlen(x);if(a+b>=cap)return 0;for(size_t i=0;i<=b;i++)d[a+i]=x[i];return 1;}
static int set(WCHAR*d,size_t cap,LPCWSTR x){d[0]=0;return add(d,cap,x);}
static int dir(LPCWSTR s){return imp_CreateDirectoryW(s,0)||((imp_GetFileAttributesW(s)&16u)&&imp_GetFileAttributesW(s)!=0xffffffffu);}
void *memcpy(void*d,const void*s,size_t n){unsigned char*a=d;const unsigned char*b=s;while(n--)*a++=*b++;return d;}
void *memset(void*d,int x,size_t n){unsigned char*a=d;while(n--)*a++=(unsigned char)x;return d;}
static int write_atomic(LPCWSTR dest,const unsigned char*p,size_t n){
 if(!set(tmp,1800,dest)||!add(tmp,1800,W(".new")))return 0;
 HANDLE f=imp_CreateFileW(tmp,0x40000000u,0,0,2,0x80,0);if(f==INVALID_HANDLE)return 0;
 DWORD written=0;int ok=imp_WriteFile(f,p,(DWORD)n,&written,0)&&written==n&&imp_FlushFileBuffers(f);imp_CloseHandle(f);
 if(!ok||!imp_MoveFileExW(tmp,dest,1|8)){imp_DeleteFileW(tmp);return 0;}return 1;
}
static const GUID clsid_link={0x00021401,0,0,{0xc0,0,0,0,0,0,0,0x46}},iid_link={0x000214f9,0,0,{0xc0,0,0,0,0,0,0,0x46}},iid_persist={0x0000010b,0,0,{0xc0,0,0,0,0,0,0,0x46}};
typedef HRESULT (*QIF)(void*,const GUID*,void**);
typedef unsigned long (*Release)(void*);
typedef HRESULT (*SetStr)(void*,LPCWSTR);
typedef HRESULT (*SetIcon)(void*,LPCWSTR,int);
typedef HRESULT (*Save)(void*,LPCWSTR,BOOL);
static int make_shortcut(void){
 // CSIDL_PROGRAMS: user Start menu / Programs; no administrator privileges.
 if(imp_SHGetFolderPathW(0,0x0002,0,0,shortcut)<0||!add(shortcut,1700,W("\\BURTSA Portfolio.lnk")))return 0;
 HRESULT co=imp_CoInitializeEx(0,2);if(co<0)return 0;
 void*link=0,*persist=0;int ok=0;
 if(imp_CoCreateInstance(&clsid_link,0,1,&iid_link,&link)<0||!link)goto done;
 void**v=*(void***)link;
 // IShellLinkW::SetDescription(7), SetWorkingDirectory(9), SetIconLocation(17), SetPath(20).
 if(((SetStr)v[20])(link,app)<0||((SetStr)v[7])(link,W("BURTSA Portfolio 2.18.0"))<0||((SetStr)v[9])(link,folder)<0||((SetIcon)v[17])(link,app,0)<0)goto done;
 if(((QIF)v[0])(link,&iid_persist,&persist)<0||!persist)goto done;
 void**u=*(void***)persist;ok=((Save)u[6])(persist,shortcut,1)>=0;
 done:if(persist)((Release)(*(void***)persist)[2])(persist);if(link)((Release)(*(void***)link)[2])(link);imp_CoUninitialize();return ok;
}
static int regstr(HKEY h,LPCWSTR name,LPCWSTR value){return imp_RegSetValueExW(h,name,0,1,(const unsigned char*)value,(DWORD)((wlen(value)+1)*2))==0;}
static int register_uninstall(void){
 HKEY h=0;DWORD disposition=0;
 if(!set(command,3600,W("cmd.exe /D /C \"\""))||!add(command,3600,uninstall)||!add(command,3600,W("\"\"")))return 0;
 if(!set(icon,1800,app)||!add(icon,1800,W(",0")))return 0;
 if(imp_RegCreateKeyExW(HKCU,W("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\BURTSA-Portfolio"),0,0,0,2,0,&h,&disposition)!=0)return 0;
 DWORD one=1;
 int ok=regstr(h,W("DisplayName"),W("BURTSA Portfolio"))&&regstr(h,W("DisplayVersion"),W("2.18.0"))&&regstr(h,W("InstallLocation"),folder)&&regstr(h,W("DisplayIcon"),icon)&&regstr(h,W("UninstallString"),command)&&imp_RegSetValueExW(h,W("NoModify"),0,4,(const unsigned char*)&one,4)==0&&imp_RegSetValueExW(h,W("NoRepair"),0,4,(const unsigned char*)&one,4)==0;
 imp_RegCloseKey(h);return ok;
}
void entry(void){
 if(imp_MessageBoxW(0,W("Instalar BURTSA Portfolio 2.18.0 para este usuario?\n\nNo se requiere administrador. Se conservaran los datos de cartera y las copias existentes."),W("Instalador BURTSA"),0x24)!=6)imp_ExitProcess(0);
 DWORD n=imp_GetEnvironmentVariableW(W("LOCALAPPDATA"),base,1500);
 if(!n||n>=1500||!add(base,1500,W("\\Programs"))||!dir(base)||!set(folder,1600,base)||!add(folder,1600,W("\\BURTSA Portfolio"))||!dir(folder)||!set(app,1700,folder)||!add(app,1700,W("\\BURTSA.exe"))||!set(uninstall,1700,folder)||!add(uninstall,1700,W("\\Desinstalar.cmd")))goto error;
 if(!write_atomic(app,app_payload,(size_t)(app_payload_end-app_payload)))goto error;
 if(!write_atomic(uninstall,uninstall_payload,(size_t)(uninstall_payload_end-uninstall_payload)))goto partial;
 int shortcut_ok=make_shortcut(),reg_ok=register_uninstall();
 if(!shortcut_ok||!reg_ok){imp_MessageBoxW(0,W("La aplicacion esta instalada, pero no se pudo crear algun acceso directo o registro de desinstalacion. Puedes abrir BURTSA.exe y Desinstalar.cmd desde la carpeta de instalacion."),W("BURTSA"),0x30);imp_ShellExecuteW(0,W("open"),folder,0,0,1);}
 if(imp_MessageBoxW(0,W("BURTSA Portfolio se ha instalado.\n\nQuieres abrir la aplicacion ahora?"),W("Instalacion completada"),0x24)==6)imp_ShellExecuteW(0,W("open"),app,0,folder,1);
 imp_ExitProcess(0);
 partial:imp_MessageBoxW(0,W("Se ha copiado BURTSA.exe, pero el desinstalador no pudo guardarse. Vuelve a ejecutar el instalador."),W("BURTSA"),0x30);imp_ExitProcess(2);
 error:imp_MessageBoxW(0,W("No se pudo instalar BURTSA. Comprueba los permisos locales y cierra cualquier instancia abierta antes de actualizar."),W("Error de instalacion"),0x10);imp_ExitProcess(1);
}
