// These are native POSIX programs, never sent to the browser's WASI compiler.
const headers=String.raw`#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>
#include <signal.h>
#include <errno.h>
#include <string.h>
`;
const io=String.raw`
static volatile sig_atomic_t stopping;
static int write_all(int fd, const char *s, size_t n) {
    while (n) {
        ssize_t k = write(fd, s, n);
        if (k < 0) { if (errno == EINTR && !stopping) continue; return -1; }
        if (k == 0) { errno = EIO; return -1; }
        s += k; n -= (size_t)k;
    }
    return 0;
}
/* A pipe is a byte stream: read may return only part of a message.
   Newline frames each string. A final partial line is also accepted. */
static int read_line(int fd, char *s, size_t cap) {
    size_t n = 0;
    for (;;) {
        char c;
        ssize_t k = read(fd, &c, 1);
        if (k < 0) { if (errno == EINTR && !stopping) continue; return -1; }
        if (k == 0) { if (!n) return 0; break; }
        if (c == '\n') break;
        if (n + 1 < cap) s[n++] = c;
    }
    s[n] = '\0'; return 1;
}
static int send_line(int fd, const char *s) {
    return write_all(fd, s, strlen(s)) < 0 || write_all(fd, "\n", 1) < 0 ? -1 : 0;
}
static int reap(pid_t pid) {
    int status;
    while (waitpid(pid, &status, 0) < 0) { if (errno != EINTR) return -1; }
    return WIFEXITED(status) && WEXITSTATUS(status) == 0 ? 0 : 1;
}
static int own_group(void) {
    if (getpgrp() == getpid()) return 0;
    return setpgid(0, 0);
}
static int handle(int sig, void (*fn)(int)) {
    struct sigaction a = {0};
    a.sa_handler = fn;
    sigemptyset(&a.sa_mask);
    return sigaction(sig, &a, NULL);
}
`;
const programs={};
programs[1]=headers+String.raw`
int main(void) {
    sigset_t set;
    sigemptyset(&set);
    sigaddset(&set, SIGINT); sigaddset(&set, SIGTSTP); sigaddset(&set, SIGALRM);
    if (sigprocmask(SIG_BLOCK, &set, NULL) < 0) { perror("sigprocmask"); return 1; }
    alarm(5);
    for (;;) {
        int sig, error = sigwait(&set, &sig);
        if (error) { errno = error; perror("sigwait"); return 1; }
        if (sig == SIGALRM) return 13; /* This question explicitly requests 13. */
        printf("%d\n", sig); fflush(stdout);
        alarm(5);
    }
}
`;
programs[2]=headers+io+String.raw`
int main(void) {
    if (own_group() < 0) { perror("setpgid"); return 1; }
    sigset_t set, old;
    sigemptyset(&set);
    sigaddset(&set, SIGTERM); sigaddset(&set, SIGINT); sigaddset(&set, SIGCHLD);
    if (sigprocmask(SIG_BLOCK, &set, &old) < 0) { perror("sigprocmask"); return 1; }
    pid_t children[5]; int count = 0;
    for (; count < 5; count++) {
        children[count] = fork();
        if (children[count] < 0) {
            perror("fork");
            for (int j = 0; j < count; j++) kill(children[j], SIGTERM);
            for (int j = 0; j < count; j++) reap(children[j]);
            return 1;
        }
        if (children[count] == 0) {
            if (handle(SIGINT, SIG_IGN) < 0 || handle(SIGTERM, SIG_DFL) < 0 ||
                sigprocmask(SIG_SETMASK, &old, NULL) < 0) { perror("child setup"); _exit(1); }
            volatile unsigned long value = 1;
            for (;;) value = value * 1664525UL + 1013904223UL;
        }
    }
    int live = 5;
    while (live) {
        int sig, error = sigwait(&set, &sig);
        if (error) {
            errno = error; perror("sigwait");
            for (int j = 0; j < 5; j++) if(children[j]>0) kill(children[j], SIGTERM);
            for (int j = 0; j < 5; j++) if(children[j]>0) reap(children[j]);
            return 1;
        }
        if (sig == SIGTERM) { puts("SIGTERM alindi; ebeveyn devam ediyor."); fflush(stdout); }
        if (sig == SIGINT && kill(0, SIGTERM) < 0) { perror("kill"); return 1; }
        /* SIGCHLD can coalesce: reap all exited children, not only one. */
        for (int j = 0; j < 5; j++) if (children[j] > 0) {
            int status; pid_t p = waitpid(children[j], &status, WNOHANG);
            if (p > 0) { printf("Biten cocuk: %ld\n", (long)p); fflush(stdout); children[j] = 0; live--; }
            else if (p < 0 && errno != EINTR) { perror("waitpid"); return 1; }
        }
    }
    return 0;
}
`;
programs[3]=headers+io+String.raw`
static void interrupt_parent(int sig) {
    (void)sig; stopping = 1; close(STDIN_FILENO);
}
int main(void) {
    int fd[2], result = 0;
    if (own_group() < 0 || handle(SIGINT, interrupt_parent) < 0 ||
        handle(SIGTERM, SIG_IGN) < 0 || handle(SIGPIPE, SIG_IGN) < 0) { perror("setup"); return 1; }
    if (pipe(fd) < 0) { perror("pipe"); return 1; }
    pid_t child = fork();
    if (child < 0) { perror("fork"); close(fd[0]); close(fd[1]); return 1; }
    if (!child) {
        close(fd[1]);
        if (handle(SIGINT, SIG_IGN) < 0 || handle(SIGTERM, SIG_DFL) < 0) { perror("sigaction"); _exit(1); }
        char s[257]; int r;
        while ((r = read_line(fd[0], s, sizeof s)) > 0) {
            size_t n = strlen(s);
            for (size_t i = 0; i < n / 2; i++) { char c=s[i];s[i]=s[n-i-1];s[n-i-1]=c; }
            if (send_line(STDOUT_FILENO, s) < 0) { perror("write"); close(fd[0]); _exit(1); }
        }
        if (r < 0) perror("read");
        close(fd[0]); _exit(r < 0 ? 1 : 0);
    }
    close(fd[0]);
    char s[257]; int r = 0;
    while (!stopping && (r = read_line(STDIN_FILENO, s, sizeof s)) > 0)
        if (send_line(fd[1], s) < 0) { if (!stopping) { perror("write"); result=1; } break; }
    if (r < 0 && !stopping) { perror("read"); result=1; }
    if (stopping && kill(0, SIGTERM) < 0) { perror("kill"); result=1; }
    close(fd[1]);
    int status = reap(child);
    if (status < 0) { perror("waitpid"); result=1; }
    else if (!stopping && status) result=1;
    return result;
}
`;
programs[4]=headers+String.raw`
int main(int argc, char **argv) {
    if (argc < 2) { errno=EINVAL; perror("dosya argumani"); return 1; }
    argv[0] = "/bin/cat";
    execv(argv[0], argv); /* argv[argc] already is NULL. */
    perror("execv");
    return 1;
}
`;
programs[5]=headers+io+String.raw`
int main(void) {
    char path[257]; int r;
    while ((r = read_line(STDIN_FILENO, path, sizeof path)) > 0) {
        pid_t child = fork();
        if (child < 0) { perror("fork"); return 1; }
        if (!child) {
            char *args[] = {"/bin/ls", "-l", path, NULL};
            execv(args[0], args); perror("execv"); _exit(1);
        }
        int status = reap(child);
        if (status < 0) { perror("waitpid"); return 1; }
        if (status) return 1;
    }
    if (r < 0) { perror("read"); return 1; }
    return 0;
}
`;
const pipeline=String.raw`
/* Both commands are forked before waiting, so a full pipe cannot deadlock. */
static int run_pipeline(char *path) {
    int fd[2];
    if (pipe(fd) < 0) { perror("pipe"); return 1; }
    pid_t first = fork();
    if (first < 0) { perror("fork"); close(fd[0]);close(fd[1]);return 1; }
    if (!first) {
        if (dup2(fd[1], STDOUT_FILENO) < 0) { perror("dup2"); _exit(1); }
        close(fd[0]);close(fd[1]);
        char *args[] = {"/bin/ls", path, NULL};
        execv(args[0], args); perror("execv"); _exit(1);
    }
    pid_t second = fork();
    if (second < 0) {
        perror("fork");close(fd[0]);close(fd[1]);kill(first,SIGTERM);reap(first);return 1;
    }
    if (!second) {
        if (dup2(fd[0], STDIN_FILENO) < 0) { perror("dup2"); _exit(1); }
        close(fd[0]);close(fd[1]);
        char *args[] = {"/bin/wc", "-w", NULL};
        execv(args[0], args);perror("execv");_exit(1);
    }
    close(fd[0]);close(fd[1]);
    int a=reap(first),b=reap(second);
    if(a<0||b<0)perror("waitpid");
    return a||b ? 1 : 0;
}
`;
programs[6]=headers+io+pipeline+String.raw`
int main(int argc, char **argv) {
    if (argc != 2) { errno=EINVAL;perror("dizin argumani");return 1; }
    return run_pipeline(argv[1]);
}
`;
programs[7]=headers+io+String.raw`
static void parent_signal(int sig) {
    if(sig==SIGINT) alarm(5);
    else { stopping=1;close(STDIN_FILENO); }
}
int main(void) {
    int a[2],b[2],result=0;
    if(own_group()<0 || handle(SIGINT,parent_signal)<0 || handle(SIGALRM,parent_signal)<0 ||
       handle(SIGTERM,SIG_IGN)<0 || handle(SIGPIPE,SIG_IGN)<0) { perror("setup");return 1; }
    if(pipe(a)<0){perror("pipe");return 1;}
    if(pipe(b)<0){perror("pipe");close(a[0]);close(a[1]);return 1;}
    pid_t parent=getpid(), first=fork();
    if(first<0){perror("fork");close(a[0]);close(a[1]);close(b[0]);close(b[1]);return 1;}
    if(!first) {
        close(a[1]);close(b[0]);
        if(handle(SIGINT,SIG_IGN)<0 || handle(SIGTERM,SIG_DFL)<0){perror("sigaction");_exit(1);}
        char s[129];int r;
        while((r=read_line(a[0],s,sizeof s))>0) {
            if(send_line(b[1],s)<0 || send_line(STDOUT_FILENO,s)<0){perror("write");r=-1;break;}
        }
        if(r<0)perror("pipe read");
        close(a[0]);close(b[1]);_exit(r<0?1:0);
    }
    pid_t second=fork();
    if(second<0){perror("fork");close(a[0]);close(a[1]);close(b[0]);close(b[1]);kill(first,SIGTERM);reap(first);return 1;}
    if(!second) {
        close(a[0]);close(a[1]);close(b[1]);
        if(handle(SIGINT,SIG_IGN)<0 || handle(SIGTERM,SIG_DFL)<0){perror("sigaction");_exit(1);}
        char s[129];int r;
        while((r=read_line(b[0],s,sizeof s))>0) {
            printf("%zu\n",strlen(s));fflush(stdout);
            if(kill(parent,SIGINT)<0){perror("kill");r=-1;break;}
        }
        if(r<0)perror("pipe read");
        close(b[0]);_exit(r<0?1:0);
    }
    close(a[0]);close(b[0]);close(b[1]);alarm(5);
    char s[129];int r=0;
    while(!stopping && (r=read_line(STDIN_FILENO,s,sizeof s))>0)
        if(send_line(a[1],s)<0){if(!stopping){perror("write");result=1;}break;}
    if(r<0&&!stopping){perror("read");result=1;}
    alarm(0);
    if(stopping && kill(0,SIGTERM)<0){perror("kill");result=1;}
    close(a[1]);
    int x=reap(first),y=reap(second);
    if(x<0||y<0){perror("waitpid");result=1;}
    else if(!stopping&&(x||y))result=1;
    return result;
}
`;
programs[8]=headers+io+pipeline+String.raw`
static void parent_signal(int sig) {
    if(sig==SIGINT) {
        const char message[]="Job is completed.\n";
        int saved=errno;
        (void)write(STDOUT_FILENO,message,sizeof message-1);
        errno=saved;
    } else {
        stopping=1;close(STDIN_FILENO);
        (void)kill(0,SIGINT); /* Also works while the parent is in waitpid. */
    }
}
static int child_input=-1;
static void child_term(int sig) { (void)sig;stopping=1;if(child_input>=0)close(child_input); }
int main(void) {
    int fd[2],result=0;
    if(own_group()<0 || handle(SIGINT,parent_signal)<0 || handle(SIGTERM,parent_signal)<0 ||
       handle(SIGPIPE,SIG_IGN)<0){perror("setup");return 1;}
    if(pipe(fd)<0){perror("pipe");return 1;}
    pid_t parent=getpid(),child=fork();
    if(child<0){perror("fork");close(fd[0]);close(fd[1]);return 1;}
    if(!child) {
        close(fd[1]);child_input=fd[0];
        if(handle(SIGINT,SIG_IGN)<0 || handle(SIGTERM,child_term)<0){perror("sigaction");_exit(1);}
        char path[129];int r=0;
        while(!stopping&&(r=read_line(fd[0],path,sizeof path))>0) {
            int status=run_pipeline(path);
            if(status){close(fd[0]);_exit(1);}
            if(kill(parent,SIGTERM)<0){perror("kill");close(fd[0]);_exit(1);}
        }
        if(r<0&&!stopping)perror("read");
        if(!stopping)close(fd[0]);
        _exit(stopping||r<0?1:0);
    }
    close(fd[0]);char path[129];int r=0;
    while(!stopping&&(r=read_line(STDIN_FILENO,path,sizeof path))>0)
        if(send_line(fd[1],path)<0){if(!stopping){perror("write");result=1;}break;}
    if(r<0&&!stopping){perror("read");result=1;}
    close(fd[1]);int status=reap(child);
    if(status<0){perror("waitpid");result=1;}else if(!stopping&&status)result=1;
    return result;
}
`;

const threadHeaders=headers+'#include <pthread.h>\n#include <time.h>\n';
programs['9a']=threadHeaders+String.raw`
typedef struct { int *A, N, K, value; } Task;
static void *fill(void *arg) {
    Task *t=arg;
    for(int j=0;j<t->N;j++)for(int k=0;k<t->K;k++)t->A[j*t->K+k]=t->value;
    return NULL;
}
int main(int argc,char **argv) {
    if(argc!=4){errno=EINVAL;perror("M N K");return 1;}
    int M=atoi(argv[1]),N=atoi(argv[2]),K=atoi(argv[3]);
    if(M<=0||N<=0||K<=0){errno=EINVAL;perror("boyut");return 1;}
    int *A=malloc((size_t)M*N*K*sizeof *A);
    Task *tasks=malloc((size_t)M*sizeof *tasks);
    pthread_t *ids=malloc((size_t)M*sizeof *ids);
    if(!A||!tasks||!ids){perror("malloc");free(A);free(tasks);free(ids);return 1;}
    int started=0,result=0;
    for(int i=0;i<M;i++) {
        tasks[i]=(Task){A+(size_t)i*N*K,N,K,0};
        if(scanf("%d",&tasks[i].value)!=1){errno=EINVAL;perror("scanf");result=1;break;}
        int e=pthread_create(&ids[i],NULL,fill,&tasks[i]);
        if(e){errno=e;perror("pthread_create");result=1;break;}started++;
    }
    for(int i=0;i<started;i++){int e=pthread_join(ids[i],NULL);if(e){errno=e;perror("pthread_join");result=1;}}
    if(!result)for(int i=0;i<M;i++)for(int j=0;j<N;j++) {
        for(int k=0;k<K;k++)printf("%d ",A[((size_t)i*N+j)*K+k]);puts("");
    }
    free(ids);free(tasks);free(A);return result;
}
`;
function matrixProgram(mode){const add=mode==='b',column=mode==='c';return threadHeaders+String.raw`
typedef struct { int *A,*B,*C; int M,N,K,index; } Task;
static void *calculate(void *arg) {
    Task *t=arg;
`+(add?String.raw`    t->C[t->index]=t->A[t->index]+t->B[t->index];
`:column?String.raw`    int col=t->index;
    for(int row=0;row<t->M;row++) {
        int sum=0;
        for(int j=0;j<t->N;j++)sum+=t->A[row*t->N+j]*t->B[j*t->K+col];
        t->C[row*t->K+col]=sum;
    }
`:String.raw`    int row=t->index;
    for(int col=0;col<t->K;col++) {
        int sum=0;
        for(int j=0;j<t->N;j++)sum+=t->A[row*t->N+j]*t->B[j*t->K+col];
        t->C[row*t->K+col]=sum;
    }
`)+String.raw`    return NULL;
}
static void display(const char *name,int *A,int rows,int cols) {
    puts(name);
    for(int i=0;i<rows;i++){for(int j=0;j<cols;j++)printf("%d ",A[i*cols+j]);puts("");}
}
int main(int argc,char **argv) {
`+`    if(argc!=${add?3:4}){errno=EINVAL;perror("${add?'M N':'M N K'}");return 1;}
    int M=atoi(argv[1]),N=atoi(argv[2]),K=${add?'N':'atoi(argv[3])'};
`+String.raw`    if(M<=0||N<=0||K<=0){errno=EINVAL;perror("boyut");return 1;}
`+`    int count=${add?'M*N':column?'K':'M'};
    size_t sizeA=(size_t)M*N,sizeB=${add?'(size_t)M*N':'(size_t)N*K'},sizeC=(size_t)M*K;
`+String.raw`    int *A=malloc(sizeA*sizeof *A),*B=malloc(sizeB*sizeof *B),*C=malloc(sizeC*sizeof *C);
    Task *tasks=malloc((size_t)count*sizeof *tasks);
    pthread_t *ids=malloc((size_t)count*sizeof *ids);
    if(!A||!B||!C||!tasks||!ids){perror("malloc");free(A);free(B);free(C);free(tasks);free(ids);return 1;}
    srand((unsigned)time(NULL));
    for(size_t i=0;i<sizeA;i++)A[i]=rand()%10;
    for(size_t i=0;i<sizeB;i++)B[i]=rand()%10;
    int started=0,result=0;
    for(int i=0;i<count;i++) {
        tasks[i]=(Task){A,B,C,M,N,K,i};
        int e=pthread_create(&ids[i],NULL,calculate,&tasks[i]);
        if(e){errno=e;perror("pthread_create");result=1;break;}started++;
    }
    for(int i=0;i<started;i++){int e=pthread_join(ids[i],NULL);if(e){errno=e;perror("pthread_join");result=1;}}
    if(!result){display("A",A,M,N);`+`display("B",B,${add?'M,N':'N,K'});display("${add?'A+B':'AB'}",C,M,K);}
`+String.raw`    free(ids);free(tasks);free(C);free(B);free(A);return result;
}
`;}
for(const mode of ['b','c','d'])programs['9'+mode]=matrixProgram(mode);

const entries=[
 [1,'Sinyalle yenilenen alarm','SIGINT veya SIGTSTP gelince sinyal numarasını yazdırıp 5 saniyelik sayacı yeniden başlat. 5 saniye sinyal gelmezse 13 koduyla çık.','Sinyalleri bloklayıp sigwait ile beklemek, bekleme ile sinyal gelişi arasındaki yarışı önler.',['SIGINT ve SIGTSTP numaraları yazdırılıyor.','Her sinyalden sonra süre yeniden 5 saniye oluyor.','Son sinyalden 5 saniye sonra çıkış kodu 13.']],
 [2,'Beş çocuk ve süreç grubu','Beş çocuk sürekli hesaplama yapsın. Ebeveyn SIGTERM’de mesaj yazıp devam etsin, SIGINT’te grubuna SIGTERM göndersin. Biten her çocuğun PID’sini yazıp tümü bitince çıksın.','SIGCHLD sinyalleri birleşebilir: waitpid ile biten bütün çocukları topla.',['Beş ayrı çocuk süreç oluşuyor.','Ebeveyn SIGTERM ile sonlanmıyor.','SIGINT bütün çocukları sonlandırıyor; beş PID yazılıyor ve zombi kalmıyor.']],
 [3,'Pipe üzerinden metni ters çevir','Ebeveynin okuduğu en çok 256 karakterlik metinleri pipe ile çocuğa aktar. Çocuk her metni ters yazdırsın. Ebeveyn SIGINT aldığında süreç grubuna SIGTERM göndersin.','Pipe mesaj değil bayt akışıdır; satır sonuyla çerçevele, kısmi read / write işlemlerini tamamla.',['abc → cba; birden fazla satır işleniyor.','Kullanılmayan pipe uçları kapalı.','SIGINT sonrasında çocuk toplanıyor ve süreçler bitiyor.']],
 [4,'exec ile cat komutunu çalıştır','Komut satırındaki bir veya daha fazla dosyayı /bin/cat programına aktar: cat file1 file2 file3 … davranışını üret.','execv argüman dizisi program adıyla başlar ve NULL ile biter. Başarılı exec geri dönmez.',['Dosyalar verilen sırayla birleştiriliyor.','Boşluk içeren dosya adı tek argüman olarak korunuyor.','exec hatasında perror ve başarısız çıkış var.']],
 [5,'Her dizin için bir çocuk','En çok 256 karakterlik bir yol oku. Her yol için çocuk oluştur; çocuk /bin/ls -l path çalıştırsın. Ebeveyn çocuğu bekledikten sonra yeni yol okusun.','fork sonrasında exec yalnızca çocukta; waitpid ise ebeveynde çalışır.',['Her yol için yeni çocuk oluşturuluyor.','Bir sonraki yolun işlenmesinden önce çocuk bekleniyor.','Girdi bitince ve hata durumlarında süreçler temizleniyor.']],
 [6,'C ile ls | wc hattı','Argümandaki mutlak yol için /bin/ls path | /bin/wc -w komut hattını pipe, fork, exec ve dup2 ile kur.','İki çocuğu da başlat, sonra bekle; önce ls’yi beklemek dolu pipe ile kilitlenebilir.',['Çıktı ls path | wc -w ile aynı.','Ebeveyn iki pipe ucunu da kapatıyor.','İki çocuk da waitpid ile toplanıyor.']],
 [7,'İki çocuklu mesaj zinciri','Ebeveyn en çok 128 karakterlik metni 1. çocuğa, o da 2. çocuğa göndersin. Birinci çocuk metni, ikinci uzunluğunu yazsın. İkinci çocuk ebeveyne SIGINT yollasın; bu sinyal 5 saniyelik alarmı yenilesin. Alarm dolunca ebeveyn gruba SIGTERM göndersin.','İki pipe kullan; her çocuk yalnızca gereken uçları açık tutsun. Ekrandaki metin ve uzunluğun sırası süreç zamanlamasına göre değişebilir.',['Metin iki çocuk üzerinden doğru aktarılıyor.','İkinci çocuk uzunluğu yazıp ebeveyne SIGINT gönderiyor.','5 saniye etkinlik olmazsa grup sonlanıyor; çocuklar bekleniyor.']],
 [8,'Sinyal ve iç içe süreç hattı','Ebeveyn okuduğu en çok 128 karakterlik yolu çocuğa göndersin. Çocuk iki çocuk daha oluşturup ls path | wc -w çalıştırsın, onları bekleyip ebeveyne SIGTERM göndersin. Ebeveyn SIGTERM’de gruba SIGINT yollayıp 0 ile çıksın; SIGINT’te “Job is completed.” yazsın. İlk çocuk SIGTERM’de 1 ile çıkmalı.','Sinyal işleyicisinde printf kullanma; sabit mesajı write ile yazdır veya bir bayrak ayarla.',['İki torun ls | wc -w hattını kuruyor.','İlk çocuk torunlarını bekleyip ebeveyne SIGTERM yolluyor.','Ebeveyn mesajı yazıp 0; ilk çocuk doğrudan SIGTERM aldığında 1 ile çıkıyor.']],
 ['9a','Thread ile 3B dizi doldur','M, N, K argümanlarını al. M adet tamsayı oku; her i. N×K dilimini i. değere ayrı bir pthread ile doldur. Bütün thread’ler bitince diziyi yazdır.','Her thread için ayrı ve yaşam süresi join sonuna kadar süren Task yapısı kullan.',['Tam M thread oluşturuluyor.','Her dilimin bütün elemanları istenen değere eşit.','join sonrasında çıktı ve dinamik bellek temizliği var.']],
 ['9b','Her eleman için bir thread','M×N A ve B matrislerini 0–9 rastgele tamsayılarla doldur. Sonuç matrisinin her elemanı için ayrı bir pthread ile A+B hesapla; A, B ve sonucu yazdır.','Rastgele değerleri thread’leri başlatmadan önce üret. Her thread yalnızca kendi sonuç hücresine yazsın.',['M×N thread oluşturuluyor.','Bütün A ve B değerleri 0–9 aralığında.','Her sonuç hücresi A[i][j]+B[i][j].']],
 ['9c','Sütun başına thread ile çarpım','M×N A ve N×K B matrislerini 0–9 değerleriyle doldur. AB’nin her sütununu ayrı bir pthread hesaplasın. A, B ve AB’yi yazdır.','K thread gerekir. Bir sonuç hücresi için N çarpım toplanır.',['K ayrı thread oluşturuluyor.','Sonuç boyutu M×K.','Her AB[i][j], A’nın i. satırı ile B’nin j. sütununun iç çarpımı.']],
 ['9d','Satır başına thread ile çarpım','M×N A ve N×K B matrislerini 0–9 değerleriyle doldur. AB’nin her satırını ayrı bir pthread hesaplasın. A, B ve AB’yi yazdır.','M thread gerekir. Döngü değişkeninin ortak adresini bütün thread’lere gönderme.',['M ayrı thread oluşturuluyor.','Sonuç boyutu M×K.','Bütün satırlar doğru; join bitmeden bellek serbest bırakılmıyor.']],
];
export const linuxQuestions=entries.map(([n,title,description,hint,checklist])=>({
  id:`c7-${n}`,language:'c',set:'Exercises 7',number:`Soru ${n}`,order:parseInt(n),title,description,
  source:'Exercises_07.pdf',page:parseInt(n)<=6?1:2,mode:'native',runtime:'linux',tests:[],hint,checklist,
  starter:`// Exercises 7 — Soru ${n}\n// Bu program Linux / WSL üzerinde çalıştırılır.\n#define _POSIX_C_SOURCE 200809L\n#include <stdio.h>\n#include <stdlib.h>\n#include <unistd.h>\n${parseInt(n)===9?'#include <pthread.h>\n':'#include <sys/wait.h>\n#include <signal.h>\n'}\nint main(int argc, char **argv) {\n    // Çözümünü buraya yaz.\n    return 0;\n}\n`,
  solution:programs[n],
  command:`gcc -std=c11 -Wall -Wextra${parseInt(n)===9?' -pthread':''} cozum.c -o cozum\n./cozum${n===4?' dosya1.txt dosya2.txt':n===6?' /tmp':n==='9b'?' 2 3':parseInt(n)===9?' 2 3 4':''}`,
  note:'Bu soru gerçek POSIX süreçleri / thread’leri gerektirir. GitHub Pages’teki C derleyicisi ve sanal Bash terminali bu API’leri çalıştırmaz; burada otomatik not verilmez. Kodunu indirip Linux veya WSL’de dene. Cevap anahtarı örnek çözümdür; Worksheet_C3.pdf ZIP’te bulunmadığından izinli işlev listesine uygunluğu ayrıca kontrol et. Örneklerde pipe satır sonuyla çerçevelenir; EOF temiz çıkış için ele alınır.',
}));
