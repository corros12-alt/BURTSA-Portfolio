#!/usr/bin/env python3
"""Build a no-runtime-dependencies Win64 PE from PIC AMD64 code and explicit PE imports.
Requires Linux GCC + GNU binutils (ELF compiler emits Microsoft x64 ABI).
The same server source also builds as a Linux verification binary.
"""
import argparse, pathlib, os, struct, subprocess, re, hashlib, shutil
ROOT=pathlib.Path(__file__).resolve().parents[1]
os.chdir(ROOT)
BUILD=ROOT/'build';BUILD.mkdir(exist_ok=True)
OUT=ROOT/'output';OUT.mkdir(exist_ok=True)
def run(*a): subprocess.run([str(x) for x in a],check=True)
def read(*a): return subprocess.check_output([str(x) for x in a],text=True)
def align(x,n): return (x+n-1)//n*n
def pack(fmt,*x): return struct.pack('<'+fmt,*x)
# Embed the complete app and reuse the audited worker in the browser with the native HTTPS transport.
worker=(ROOT/'src/worker.js').read_text().replace('export default {async fetch(req)', 'const desktopWorker = {async fetch(req)')
# Desktop server has no ASSETS object; only /api/market paths reach the worker.
(BUILD/'desktop-bridge.js').write_text((ROOT/'src/desktop-before.js').read_text()+'\n'+worker+'\n'+(ROOT/'src/desktop-after.js').read_text())
blob=bytearray();entries=[]
for p in sorted((ROOT/'web').iterdir()):
 if not p.is_file():continue
 suffix=p.suffix
 typ={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.ico':'image/x-icon','.png':'image/png'}.get(suffix)
 if not typ:continue
 raw=p.read_bytes();entries.append(('/'+p.name,len(blob),len(raw),typ));blob.extend(raw)
raw=(BUILD/'desktop-bridge.js').read_bytes();entries.append(('/desktop-bridge.js',len(blob),len(raw),'text/javascript; charset=utf-8'));blob.extend(raw)
(BUILD/'assets.bin').write_bytes(blob)
src=['#ifndef ASSETS_H','#define ASSETS_H','#include <stddef.h>','extern const unsigned char asset_blob[];','static int asset_eq(const char *a,const char*b){while(*a&&*a==*b){a++;b++;}return *a==*b;}','static int asset_get(const char *path,const unsigned char **p,size_t *n,const char **type){if(asset_eq(path,"/"))path="/index.html";']
for name,off,n,typ in entries:
 src.append(f'if(asset_eq(path,"{name}")){{*p=asset_blob+{off};*n={n};*type="{typ}";return 1;}}')
src+=['return 0;}','#endif']
(BUILD/'assets.h').write_text('\n'.join(src)+'\n')
(BUILD/'assets.S').write_text('.section .rodata.assets,"a",@progbits\n.balign 16\n.globl asset_blob\nasset_blob:\n.incbin "build/assets.bin"\n.section .note.GNU-stack,"",@progbits\n')
imports={
 'KERNEL32.dll':'ExitProcess GetProcessHeap HeapAlloc HeapReAlloc HeapFree GetTickCount64 Sleep GetEnvironmentVariableW CreateDirectoryW GetLastError GetFileAttributesW CreateFileW GetFileSizeEx ReadFile WriteFile FlushFileBuffers CloseHandle MoveFileExW DeleteFileW CreateThread',
 'USER32.dll':'MessageBoxW',
 'SHELL32.dll':'ShellExecuteW',
 'WS2_32.dll':'WSAStartup socket bind listen accept recv send closesocket setsockopt WSAPoll',
 'WINHTTP.dll':'WinHttpOpen WinHttpConnect WinHttpOpenRequest WinHttpSetTimeouts WinHttpSetOption WinHttpSendRequest WinHttpReceiveResponse WinHttpQueryHeaders WinHttpReadData WinHttpCloseHandle'
}
def imports_asm():
 lines=['.section .idata,"aw",@progbits','.balign 8','.globl import_directory','import_directory:']
 for i,dll in enumerate(imports):lines.append(f'.long ilt{i},0,0,dll{i},iat{i}')
 lines+=['.long 0,0,0,0,0','.globl import_directory_end','import_directory_end:','.balign 8']
 for i,funcs in enumerate(imports.values()):
  lines.append(f'ilt{i}:')
  for fn in funcs.split():lines.append(f'.quad hint_{fn}')
  lines.append('.quad 0')
 lines+=['.globl iat_begin','iat_begin:']
 for i,funcs in enumerate(imports.values()):
  lines.append(f'iat{i}:')
  for fn in funcs.split():lines+= [f'.globl imp_{fn}',f'imp_{fn}:',f'.quad hint_{fn}']
  lines.append('.quad 0')
 lines+=['.globl iat_end','iat_end:']
 for i,(dll,funcs) in enumerate(imports.items()):
  lines += [f'dll{i}:',f'.asciz "{dll}"']
  for fn in funcs.split():lines+=['.balign 2',f'hint_{fn}:','.short 0',f'.asciz "{fn}"']
 lines.append('.section .note.GNU-stack,"",@progbits')
 (BUILD/'imports.S').write_text('\n'.join(lines)+'\n')
def make_resources(rva):
 ico=(ROOT/'web/icon.ico').read_bytes();_,typ,n=struct.unpack_from('<HHH',ico,0);assert typ==1
 group=bytearray(pack('HHH',0,1,n));payload={}
 for i in range(n):
  w,h,color,res,planes,bpp,size,off=struct.unpack_from('<BBBBHHII',ico,6+i*16)
  group.extend(pack('BBBBHHIH',w,h,color,res,planes,bpp,size,i+1));payload[i+1]=ico[off:off+size]
 manifest=b'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0"><assemblyIdentity version="2.18.0.0" processorArchitecture="amd64" name="BURTSA.Portfolio" type="win32"/><trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo></assembly>'
 tree={3:{i:{1033:data} for i,data in payload.items()},14:{1:{1033:bytes(group)}},24:{1:{1033:manifest}}}
 buf=bytearray();leaves=[]
 def directory(d):
  pos=len(buf);buf.extend(pack('IIHHHH',0,0,0,0,0,len(d)));entrypos=len(buf);buf.extend(b'\x00'*(len(d)*8))
  for j,(k,v) in enumerate(sorted(d.items())):
   if isinstance(v,dict):off=directory(v)|0x80000000
   else:
    off=len(buf);buf.extend(b'\x00'*16);leaves.append((off,v))
   struct.pack_into('<II',buf,entrypos+j*8,k,off)
  return pos
 directory(tree)
 for off,data in leaves:
  buf.extend(b'\x00'*(align(len(buf),4)-len(buf)));pos=len(buf);buf.extend(data);struct.pack_into('<IIII',buf,off,rva+pos,len(data),0,0)
 return bytes(buf)
def win_build(setup=False):
 if setup:
  imports.clear()
  imports.update({
   'KERNEL32.dll':'ExitProcess GetEnvironmentVariableW CreateDirectoryW GetLastError GetFileAttributesW CreateFileW WriteFile FlushFileBuffers CloseHandle MoveFileExW DeleteFileW',
   'USER32.dll':'MessageBoxW',
   'SHELL32.dll':'ShellExecuteW SHGetFolderPathW',
   'OLE32.dll':'CoInitializeEx CoUninitialize CoCreateInstance',
   'ADVAPI32.dll':'RegCreateKeyExW RegSetValueExW RegCloseKey'
  })
  (BUILD/'install_assets.S').write_text('.section .rodata.assets,"a",@progbits\n.balign 16\n.globl app_payload, app_payload_end, uninstall_payload, uninstall_payload_end\napp_payload:\n.incbin "output/BURTSA-Portfolio-2.18.0-Windows-x64.exe"\napp_payload_end:\nuninstall_payload:\n.incbin "src/uninstall.cmd"\nuninstall_payload_end:\n.section .note.GNU-stack,"",@progbits\n')
 imports_asm()
 flags=['gcc','-c','-mabi=ms','-fshort-wchar','-fPIE','-ffreestanding','-fno-builtin','-fno-stack-protector','-fstack-clash-protection','-fno-asynchronous-unwind-tables','-fno-unwind-tables','-fno-tree-loop-distribute-patterns','-mno-red-zone','-O2','-Wall','-Wextra','-Ibuild','-Isrc']
 sources=['setup'] if setup else ['server','platform_windows']
 for f in sources:run(*flags,'src/'+f+'.c','-o','build/'+f+'.o')
 asset_name='install_assets' if setup else 'assets'
 run('gcc','-c','build/'+asset_name+'.S','-o','build/'+asset_name+'.o');run('gcc','-c','build/imports.S','-o','build/imports.o')
 (BUILD/'link.ld').write_text('''ENTRY(entry)
SECTIONS {
 . = 0x1000;
 .text : { *(.text .text.*) }
 . = ALIGN(0x1000);
 .rdata : { *(.rodata .rodata.*) }
 . = ALIGN(0x1000);
 .data : { *(.data .data.*) *(.got .got.*) }
 . = ALIGN(0x1000);
 .idata : { *(.idata) }
 . = ALIGN(0x1000);
 .bss (NOLOAD) : { *(.bss .bss.*) *(COMMON) }
 /DISCARD/ : { *(.comment) *(.note*) *(.eh_frame*) *(.gnu*) }
}
''')
 # Reject absolute runtime pointers in application code/data: PE supports ASLR because all app references are RIP-relative.
 for f in sources:
  reloc=read('readelf','-rW','build/'+f+'.o')
  if re.search(r'R_X86_64_(?:64|32S?)\s',reloc):raise RuntimeError('Absolute object relocation requires a PE fixup: '+f+'\n'+reloc)
 run('ld','-T','build/link.ld','-o','build/desktop.elf',*[f'build/{f}.o' for f in sources],f'build/{asset_name}.o','build/imports.o')
 syms={}
 for l in read('nm','-n','build/desktop.elf').splitlines():
  f=l.split()
  if len(f)==3:syms[f[2]]=int(f[0],16)
 sections=[];traits={'.text':0x60000020,'.rdata':0x40000040,'.data':0xc0000040,'.idata':0xc0000040,'.bss':0xc0000080}
 for line in read('readelf','-SW','build/desktop.elf').splitlines():
  m=re.search(r'\[\s*\d+\]\s+(\.\w+)\s+(\w+)\s+([0-9a-f]+)\s+([0-9a-f]+)\s+([0-9a-f]+)',line)
  if not m or m[1] not in traits:continue
  name,kind,addr,_,size=m.groups();rva=int(addr,16);sz=int(size,16)
  if not sz:continue
  raw=b''
  if kind!='NOBITS':
   dest=BUILD/(name[1:]+'.bin');run('objcopy','--dump-section',name+'='+str(dest),'build/desktop.elf');raw=dest.read_bytes();assert len(raw)==sz
  sections.append([name,rva,sz,raw,traits[name]])
 sections.sort(key=lambda s:s[1])
 # PE icon resource and empty relocation block. All executable references are position-independent.
 rva=align(max(s[1]+s[2] for s in sections),4096);rsrc=make_resources(rva);sections.append(['.rsrc',rva,len(rsrc),rsrc,0x40000040])
 rel_rva=align(rva+len(rsrc),4096);reloc=pack('IIHH',0x1000,12,0,0);sections.append(['.reloc',rel_rva,len(reloc),reloc,0x42000040])
 n=len(sections);headersize=align(0x80+4+20+240+40*n,512);rawptr=headersize;data=bytearray();section_headers=bytearray();code=init=uninit=0
 for name,rva,sz,raw,attr in sections:
  rawsize=align(len(raw),512);p=rawptr if rawsize else 0
  section_headers.extend(pack('8sIIIIIIHHI',name.encode().ljust(8,b'\0'),sz,rva,rawsize,p,0,0,0,0,attr))
  data.extend(raw);data.extend(b'\0'*(rawsize-len(raw)));rawptr+=rawsize
  if attr&0x20:code+=rawsize
  elif attr&0x40:init+=rawsize
  elif attr&0x80:uninit+=align(sz,512)
 dos=bytearray(0x80);dos[:2]=b'MZ';struct.pack_into('<I',dos,0x3c,0x80);msg=b'This program requires Windows.';dos[0x40:0x40+len(msg)]=msg
 coff=pack('HHIIIHH',0x8664,n,0,0,0,240,0x22)
 opt=pack('HBBIIIIIQIIHHHHHHIIIIHHQQQQII',0x20b,1,0,code,init,uninit,syms['entry'],0x1000,0x140000000,4096,512,6,0,1,0,6,0,0,align(rel_rva+len(reloc),4096),headersize,0,2,0x160,8*1024*1024,65536,1024*1024,65536,0,16)
 assert len(opt)==112,len(opt)
 dirs=[(0,0)]*16;dirs[1]=(syms['import_directory'],syms['import_directory_end']-syms['import_directory']);dirs[2]=(sections[-2][1],len(rsrc));dirs[5]=(rel_rva,len(reloc));dirs[12]=(syms['iat_begin'],syms['iat_end']-syms['iat_begin'])
 pe=bytes(dos)+b'PE\x00\x00'+coff+opt+b''.join(pack('II',*d) for d in dirs)+section_headers
 assert len(pe)<=headersize;pe+=b'\0'*(headersize-len(pe))+data
 result=OUT/('BURTSA-Setup-2.18.0-Windows-x64.exe' if setup else 'BURTSA-Portfolio-2.18.0-Windows-x64.exe');result.write_bytes(pe);print(result,len(pe),'bytes',hashlib.sha256(pe).hexdigest())
def linux_build():run('gcc','-O2','-Wall','-Wextra','-pthread','-Ibuild','-Isrc','src/server.c','src/platform_linux.c','build/assets.S','-lcurl','-o','build/burtsa-linux-test')
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--linux',action='store_true');args=parser.parse_args()
 if args.linux:linux_build()
 else:
  win_build()
  win_build(setup=True)
