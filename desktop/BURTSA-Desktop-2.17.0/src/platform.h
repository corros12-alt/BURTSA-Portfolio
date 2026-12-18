#ifndef BURTSA_PLATFORM_H
#define BURTSA_PLATFORM_H
#include <stdint.h>
#include <stddef.h>

#define PORT 38641
#define HOST "127.0.0.1:38641"
#define ORIGIN "http://" HOST
#define BODY_MAX (16u*1024u*1024u)
#define RELAY_MAX (17u*1024u*1024u)

typedef uintptr_t sock_t;
#define BAD_SOCK ((sock_t)-1)
typedef struct {int status; unsigned char *body; size_t len; char location[4096];} Relay;
void *allocate(size_t n);
void *resize_mem(void *p,size_t n);
void deallocate(void *p);
uint64_t clock_ms(void);
void sleep_ms(unsigned ms);
int init_platform(void);
sock_t listen_local(void);
sock_t accept_socket(sock_t s);
int wait_socket(sock_t s,int ms);
int read_socket(sock_t s,void *buf,int n);
int write_socket(sock_t s,const void *buf,int n);
void close_socket(sock_t s);
int thread_start(void(*fn)(void*),void *arg);
int load_state(unsigned char **out,size_t *len);
int save_update_backup(const unsigned char *body,size_t len);
int save_state(const unsigned char *body,size_t len);
int open_app(void);
void open_data_folder(void);
void show_error(const char *msg);
int https_relay(const char *host,const char *path,const char *method,const char *type,const char *accept,const unsigned char *body,size_t len,Relay *out);
#endif
