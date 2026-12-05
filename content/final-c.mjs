// Exercises 6: original signatures, actual C execution, allocation and link checks.
export const finalCQuestions=[];
const types=`typedef struct Node { int key; struct Node *next, *prev; } Node;
typedef struct Node_C { int key; struct Node_C *next; } Node_C;
typedef struct Node_T { int key, depth; struct Node_T *left, *right, *parent; } Node_T;
`;
const instrumentation=String.raw`
static void *bil_ptrs[4096];
static size_t bil_sizes[4096];
static int bil_count, bil_error, bil_fail_after = -1;
static Node *bil_original_nodes[200];
static int bil_original_keys[200], bil_original_count;
static int bil_slot(void *p) { for(int i=0;i<bil_count;i++) if(bil_ptrs[i]==p && p) return i; return -1; }
static void *bil_malloc(size_t n) {
    if(bil_fail_after==0) return NULL;
    if(bil_fail_after>0) bil_fail_after--;
    void *p=malloc(n?n:1);
    if(p) { if(bil_count==4096) { free(p); return NULL; } bil_ptrs[bil_count]=p; bil_sizes[bil_count++]=n; }
    return p;
}
static void bil_free(void *p) {
    if(!p) return;
    int i=bil_slot(p);
    if(i<0) { bil_error=1; return; }
    bil_ptrs[i]=NULL; free(p);
}
static void *bil_calloc(size_t n,size_t s) { void *p=bil_malloc(n*s); if(p) for(size_t i=0;i<n*s;i++) ((unsigned char*)p)[i]=0; return p; }
static void *bil_realloc(void *p,size_t n) {
    if(!p) return bil_malloc(n);
    if(!n) { bil_free(p); return NULL; }
    int i=bil_slot(p); if(i<0) { bil_error=1; return NULL; }
    void *q=bil_malloc(n); if(!q) return NULL;
    size_t s=bil_sizes[i]<n?bil_sizes[i]:n;
    for(size_t j=0;j<s;j++) ((unsigned char*)q)[j]=((unsigned char*)p)[j];
    bil_free(p); return q;
}
#define malloc bil_malloc
#define calloc bil_calloc
#define realloc bil_realloc
#define free bil_free
static int bil_has(void *p,size_t n) { int i=bil_slot(p); return i>=0 && bil_sizes[i]>=n; }
static void bil_require(int ok) { if(!ok) { puts("Bellek veya baglanti hatasi"); exit(1); } }
static void bil_preserved(void) { for(int i=0;i<bil_original_count;i++) if(bil_has(bil_original_nodes[i],sizeof(Node))) bil_require(bil_original_nodes[i]->key==bil_original_keys[i]); }
static void bil_finish(void) { int live=0; for(int i=0;i<bil_count;i++) if(bil_ptrs[i]) live++; if(live||bil_error) printf("Bellek hatasi: %d acik blok, %d gecersiz free\n",live,bil_error); }
static Node *bil_list(int *v,int n) {
    Node *h=NULL,*tail=NULL;
    for(int i=0;i<n;i++) { Node *p=malloc(sizeof *p); bil_require(p!=NULL); p->key=v[i];p->next=NULL;p->prev=tail;if(tail)tail->next=p;else h=p;tail=p;bil_original_nodes[bil_original_count]=p;bil_original_keys[bil_original_count++]=v[i]; }
    return h;
}
static void bil_show(Node *h) {
    bil_preserved();
    Node *p=h,*prev=NULL; int count=0;
    while(p) { bil_require(++count<=100 && bil_has(p,sizeof *p) && p->prev==prev); printf("%d ",p->key); prev=p;p=p->next; } puts("");
    p=prev;count=0;
    while(p) { bil_require(++count<=100 && bil_has(p,sizeof *p)); printf("%d ",p->key);p=p->prev; } puts("");
}
static void bil_drop(Node *h) { bil_preserved();while(h) { bil_require(bil_has(h,sizeof *h));Node *p=h->next;free(h);h=p; } }
static float **bil_matrix(int m,int *ns) {
    float **a=malloc(m*sizeof *a);for(int i=0;i<m;i++){a[i]=malloc(ns[i]*sizeof **a);for(int j=0;j<ns[i];j++)a[i][j]=(i+1)*10+j;}return a;
}
static void bil_drop2(float **a,int m) { for(int i=0;i<m;i++)free(a[i]);free(a); }
static float ***bil_cube(int m,int n,int k) {
    float ***a=malloc(m*sizeof *a);for(int i=0;i<m;i++){a[i]=malloc(n*sizeof **a);for(int j=0;j<n;j++){a[i][j]=malloc(k*sizeof ***a);for(int z=0;z<k;z++)a[i][j][z]=i*100+j*10+z;}}return a;
}
static void bil_drop3(float ***a,int m,int n) { for(int i=0;i<m;i++){for(int j=0;j<n;j++)free(a[i][j]);free(a[i]);}free(a); }
static Node_T *bil_tree(int *v,int n) {
    Node_T *root=NULL;
    for(int i=0;i<n;i++){Node_T **p=&root,*par=NULL;while(*p){par=*p;p=v[i]<par->key?&par->left:&par->right;}*p=malloc(sizeof **p);**p=(Node_T){v[i],par?par->depth+1:0,NULL,NULL,par};}return root;
}
static void bil_tree_show(Node_T *p,Node_T *par,int depth) {
    if(!p)return;bil_require(depth<100 && bil_has(p,sizeof *p) && p->parent==par && p->depth==depth);
    bil_tree_show(p->left,p,depth+1);printf("%d %d\n",p->key,p->depth);bil_tree_show(p->right,p,depth+1);
}
static void bil_tree_drop(Node_T *p) { if(p){bil_tree_drop(p->left);bil_tree_drop(p->right);free(p);} }
`;
const prefix='#include <stdio.h>\n#include <stdlib.h>\n'+types+instrumentation;
const arr=a=>`{${a.length?a.join(','):0}}`;
const line=a=>a.join(' ')+'\n';
const displayList=a=>line(a)+line([...a].reverse());
const add=(n,title,description,signature,solution,cases,hint,extra={})=>{
  const name=`soru${String(n).padStart(2,'0')}`;
  finalCQuestions.push({id:`c6-${n}`,language:'c',set:'Exercises 6',number:name,order:n,title,description,
    source:'Exercises_06.pdf',page:n<=7?1:n<=15?2:3,mode:'function',compare:'tokens',prefix,
    definitions:n>=19?types.split('typedef struct Node_T')[1].replace(/^/,'typedef struct Node_T'):n===18?'typedef struct Node_C { int key; struct Node_C *next; } Node_C;':n>=9?'typedef struct Node { int key; struct Node *next, *prev; } Node;':'',
    harness:'\nint main(void){int t=0;scanf("%d",&t);switch(t){'+cases.map((c,i)=>`case ${i}:{${c.body.replaceAll('FN',name)}break;}`).join('\n')+'}bil_finish();return 0;}\n',
    starter:`${signature.replace('FN',name)} {\n    // Çözümünü buraya yaz.\n${signature.startsWith('void ')?'':'    return 0;\n'}}\n`,
    solution:solution.replaceAll('FN',name),tests:cases.map((c,i)=>({name:c.name,display:c.display||c.name,stdin:`${i}\n${c.stdin||''}`,args:[],expected:c.expected})),hint,
    note:'Yalnızca fonksiyonu yaz; başlıklar, gerekli struct türleri ve main hazırdır. Dizi ve struct için dinamik bellek kullan. Testler sonuçları, bağlantıları ve bu senaryolardaki bellek sızıntılarını kontrol eder; bütün C bellek hatalarını, karmaşıklığı veya izinli işlev listesini kanıtlamaz. Worksheet_C2.pdf final ZIP’inde bulunmuyor; izinli işlevleri hocanın belgesinden kontrol et.',...extra});
};

const ragged=[[2,3,1],[1],[4,1,2,3]];
add(1,'Değişken satırlı matris ayır','M satırlı bir float matrisi dinamik olarak ayır. i. satırın uzunluğu Ns[i]. Matrisin adresini döndür; süre O(M).',
 'float **FN(int M, int *Ns)',String.raw`float **FN(int M, int *Ns) {
    float **A = malloc(M * sizeof *A);
    if (!A) return NULL;
    for (int i = 0; i < M; i++) {
        A[i] = malloc(Ns[i] * sizeof **A);
        if (!A[i]) {
            while (i > 0) free(A[--i]);
            free(A);
            return NULL;
        }
    }
    return A;
}`,ragged.map(ns=>({name:`Satır uzunlukları: ${ns}`,body:`int ns[]=${arr(ns)};float **a=FN(${ns.length},ns);bil_require(bil_has(a,${ns.length}*sizeof *a));for(int i=0;i<${ns.length};i++){bil_require(bil_has(a[i],ns[i]*sizeof **a));for(int j=0;j<ns[i];j++)a[i][j]=i*10+j;}for(int i=0;i<${ns.length};i++){for(int j=0;j<ns[i];j++)printf("%.1f ",a[i][j]);puts("");}bil_drop2(a,${ns.length});`,expected:ns.map((n,i)=>Array.from({length:n},(_,j)=>(i*10+j).toFixed(1)).join(' ')).join('\n')+'\n'})),
 'Önce M satır işaretçisi, sonra her satır için Ns[i] float ayır.');
add(2,'Dinamik matrisi serbest bırak','Değişken uzunluklu M satırı ve en son satır işaretçileri dizisini serbest bırak. Süre O(M), ek alan O(1).',
 'void FN(float **A, int M)',String.raw`void FN(float **A, int M) {
    for (int i = 0; i < M; i++) free(A[i]);
    free(A);
}`,ragged.map(ns=>({name:`${ns.length} satırın tüm blokları`,body:`int ns[]=${arr(ns)};float **a=bil_matrix(${ns.length},ns);FN(a,${ns.length});puts("Tamam");`,expected:'Tamam\n'})),
 'A’yı önce serbest bırakırsan satır adreslerine güvenle erişemezsin.');
add(3,'Matris elemanlarını kullanıcıdan oku','Satır sırasıyla toplam Ns[0] + … + Ns[M−1] float oku ve A’ya yaz. Ek alan O(1).',
 'void FN(float **A, int M, int *Ns)',String.raw`void FN(float **A, int M, int *Ns) {
    for (int i = 0; i < M; i++)
        for (int j = 0; j < Ns[i]; j++) scanf("%f", &A[i][j]);
}`,ragged.map(ns=>{let v=ns.flatMap((n,i)=>Array.from({length:n},(_,j)=>i-j+0.5));return{name:`${ns.join(', ')} uzunluklu satırlar`,stdin:v.join(' ')+'\n',body:`int ns[]=${arr(ns)};float **a=bil_matrix(${ns.length},ns);FN(a,${ns.length},ns);for(int i=0;i<${ns.length};i++)for(int j=0;j<ns[i];j++)printf("%.1f ",a[i][j]);puts("");bil_drop2(a,${ns.length});`,expected:line(v.map(x=>x.toFixed(1)))};}),
 'scanf için float elemanının adresini ve %f biçimini kullan.');
add(4,'Satır ortalamalarını döndür','Her satırın ortalamasını M elemanlı yeni bir dinamik float dizisine yaz ve adresini döndür. A’yı değiştirme. Testlerde satırlar boş değildir.',
 'float *FN(float **A, int M, int *Ns)',String.raw`float *FN(float **A, int M, int *Ns) {
    float *means = malloc(M * sizeof *means);
    if (!means) return NULL;
    for (int i = 0; i < M; i++) {
        means[i] = 0;
        for (int j = 0; j < Ns[i]; j++) means[i] += A[i][j];
        means[i] /= Ns[i];
    }
    return means;
}`,ragged.map(ns=>({name:`Ortalamalar: ${ns.length} satır`,body:`int ns[]=${arr(ns)};float **a=bil_matrix(${ns.length},ns);float *r=FN(a,${ns.length},ns);bil_require(bil_has(r,${ns.length}*sizeof *r));for(int i=0;i<${ns.length};i++){printf("%.2f ",r[i]);for(int j=0;j<ns[i];j++)bil_require(a[i][j]==(i+1)*10+j);}puts("");free(r);bil_drop2(a,${ns.length});`,expected:line(ns.map((n,i)=>((i+1)*10+(n-1)/2).toFixed(2)))})),
 'Toplamı her satır için sıfırla; sonucu o satırın uzunluğuna böl.');
const cubes=[[2,3,4],[1,1,1],[3,1,2]];
add(5,'Üç boyutlu dizi ayır','M × N × K boyutlu bir float dizisini dinamik ayır ve float*** döndür. Süre O(MN).',
 'float ***FN(int M, int N, int K)',String.raw`float ***FN(int M, int N, int K) {
    float ***A = malloc(M * sizeof *A);
    if (!A) return NULL;
    for (int i = 0; i < M; i++) {
        A[i] = malloc(N * sizeof **A);
        if (!A[i]) {
            for (int x = 0; x < i; x++) {
                for (int y = 0; y < N; y++) free(A[x][y]);
                free(A[x]);
            }
            free(A); return NULL;
        }
        for (int j = 0; j < N; j++) {
            A[i][j] = malloc(K * sizeof ***A);
            if (!A[i][j]) {
                for (int y = 0; y < j; y++) free(A[i][y]);
                free(A[i]);
                for (int x = 0; x < i; x++) {
                    for (int y = 0; y < N; y++) free(A[x][y]);
                    free(A[x]);
                }
                free(A); return NULL;
            }
        }
    }
    return A;
}`,cubes.map(([m,n,k])=>({name:`${m} × ${n} × ${k}`,body:`float ***a=FN(${m},${n},${k});bil_require(bil_has(a,${m}*sizeof *a));for(int i=0;i<${m};i++){bil_require(bil_has(a[i],${n}*sizeof **a));for(int j=0;j<${n};j++){bil_require(bil_has(a[i][j],${k}*sizeof ***a));for(int z=0;z<${k};z++)a[i][j][z]=i*100+j*10+z;}}for(int i=0;i<${m};i++)for(int j=0;j<${n};j++)for(int z=0;z<${k};z++)printf("%.0f ",a[i][j][z]);puts("");bil_drop3(a,${m},${n});`,expected:line(Array.from({length:m},(_,i)=>Array.from({length:n},(_,j)=>Array.from({length:k},(_,z)=>i*100+j*10+z))).flat(2))})),
 'Üç düzeyde boyutlar: M adet float**, N adet float*, K adet float.');
add(6,'Üç boyutlu diziyi serbest bırak','M × N × K dinamik dizinin bütün bloklarını içten dışa serbest bırak. Süre O(MN), ek alan O(1).',
 'void FN(float ***A, int M, int N, int K)',String.raw`void FN(float ***A, int M, int N, int K) {
    (void)K;
    for (int i = 0; i < M; i++) {
        for (int j = 0; j < N; j++) free(A[i][j]);
        free(A[i]);
    }
    free(A);
}`,cubes.map(([m,n,k])=>({name:`${m} × ${n} × ${k} belleğini bırak`,body:`float ***a=bil_cube(${m},${n},${k});FN(a,${m},${n},${k});puts("Tamam");`,expected:'Tamam\n'})),
 'Tek tek float değerleri değil, malloc ile oluşturulan bloklar serbest bırakılır.');
add(7,'Üç boyutlu diziye girdi oku','M, N, K sırasıyla iç içe döngüler kullanarak float elemanlarını kullanıcıdan oku. Süre O(MNK), ek alan O(1).',
 'void FN(float ***A, int M, int N, int K)',String.raw`void FN(float ***A, int M, int N, int K) {
    for (int i = 0; i < M; i++)
        for (int j = 0; j < N; j++)
            for (int k = 0; k < K; k++) scanf("%f", &A[i][j][k]);
}`,cubes.map(([m,n,k])=>{const v=Array.from({length:m*n*k},(_,i)=>i-5.5);return{name:`${m} × ${n} × ${k} değer oku`,stdin:line(v),body:`float ***a=bil_cube(${m},${n},${k});FN(a,${m},${n},${k});for(int i=0;i<${m};i++)for(int j=0;j<${n};j++)for(int z=0;z<${k};z++)printf("%.1f ",a[i][j][z]);puts("");bil_drop3(a,${m},${n});`,expected:line(v.map(x=>x.toFixed(1)))};}),
 'En sağdaki K indisi en hızlı değişir.');
add(8,'Seçilen eksende ortalama al','A’nın dim ekseni boyunca ortalamasını alıp yeni bir 2B dinamik matris döndür. dim=0 için N×K, dim=1 için M×K, dim=2 için M×N sonuç üret. Girdiyi değiştirme.',
 'float **FN(float ***A, int M, int N, int K, int dim)',String.raw`float **FN(float ***A, int M, int N, int K, int dim) {
    int rows = dim == 0 ? N : M;
    int cols = dim == 2 ? N : K;
    int count = dim == 0 ? M : dim == 1 ? N : K;
    float **R = malloc(rows * sizeof *R);
    if (!R) return NULL;
    for (int i = 0; i < rows; i++) {
        R[i] = malloc(cols * sizeof **R);
        if (!R[i]) {
            while (i > 0) free(R[--i]);
            free(R); return NULL;
        }
        for (int j = 0; j < cols; j++) {
            R[i][j] = 0;
            for (int t = 0; t < count; t++)
                R[i][j] += dim == 0 ? A[t][i][j] : dim == 1 ? A[i][t][j] : A[i][j][t];
            R[i][j] /= count;
        }
    }
    return R;
}`,[...cubes.flatMap(d=>[0,1,2].map(dim=>[...d,dim]))].map(([m,n,k,dim])=>{const rows=dim===0?n:m,cols=dim===2?n:k;const v=Array.from({length:rows},(_,i)=>Array.from({length:cols},(_,j)=>dim===0?(m-1)*50+i*10+j:dim===1?i*100+(n-1)*5+j:i*100+j*10+(k-1)/2));return{name:`${m}×${n}×${k}, dim=${dim}`,body:`float ***a=bil_cube(${m},${n},${k});float **r=FN(a,${m},${n},${k},${dim});bil_require(bil_has(r,${rows}*sizeof *r));for(int i=0;i<${rows};i++){bil_require(bil_has(r[i],${cols}*sizeof **r));for(int j=0;j<${cols};j++)printf("%.2f ",r[i][j]);puts("");}for(int i=0;i<${m};i++)for(int j=0;j<${n};j++)for(int z=0;z<${k};z++)bil_require(a[i][j][z]==i*100+j*10+z);bil_drop2(r,${rows});bil_drop3(a,${m},${n});`,expected:v.map(row=>row.map(x=>x.toFixed(2)).join(' ')).join('\n')+'\n'};}),
 'Ortalamaya alınan boyut sonuçtan çıkar; diğer iki indisi koru.');

const lists=[[],[7],[3,8,12,20],[-5,0,9]];
const listSetup=a=>`int v[]=${arr(a)};Node *h=bil_list(v,${a.length});`;
add(9,'Çift bağlı listede ara','key değerine sahip düğümün kendi adresini döndür. Bulunamazsa NULL. Listeyi değiştirme.',
 'Node *FN(Node *head, int key)',String.raw`Node *FN(Node *head, int key) {
    while (head && head->key != key) head = head->next;
    return head;
}`,lists.flatMap(a=>[a[0]??10,a.at(-1)??20,999].map(key=>({name:`[${a}] içinde ${key}`,body:listSetup(a)+`Node *expected=h;while(expected&&expected->key!=${key})expected=expected->next;Node *r=FN(h,${key});printf("%d\\n",r==expected);bil_show(h);bil_drop(h);`,expected:'1\n'+displayList(a)}))),
 'Yeni düğüm oluşturma; mevcut düğümün adresi isteniyor.');
add(10,'Çift bağlı listeyi yazdır','Baştan sona her düğümün key değerini yazdır. Değerler arasına boşluk veya satır sonu koy; listeyi değiştirme.',
 'void FN(Node *head)',String.raw`void FN(Node *head) {
    while (head) {
        printf("%d ", head->key);
        head = head->next;
    }
    puts("");
}`,lists.filter(a=>a.length).map(a=>({name:`[${a}] değerlerini yazdır`,body:listSetup(a)+`FN(h);bil_require(h->key==${a[0]});bil_drop(h);`,expected:line(a)})),
 'head NULL olana kadar next üzerinden ilerle.');
add(11,'Çift bağlı listeye ekle','Yeni düğümü 1’den başlayan i. konuma ekle. i listeyi aşarsa sona ekle. Başarılıysa 1, bellek ayrılamazsa 0 döndür. next ve prev bağlantılarını koru.',
 'int FN(Node **headPtr, int key, int i)',String.raw`int FN(Node **headPtr, int key, int i) {
    Node *node = malloc(sizeof *node);
    if (!node) return 0;
    Node *cur = *headPtr, *prev = NULL;
    for (int pos = 1; cur && pos < i; pos++) { prev = cur; cur = cur->next; }
    node->key = key; node->prev = prev; node->next = cur;
    if (prev) prev->next = node; else *headPtr = node;
    if (cur) cur->prev = node;
    return 1;
}`,[...lists.flatMap(a=>[1,2,20].map(i=>{const b=[...a];b.splice(Math.min(i-1,a.length),0,42);return{name:`[${a}], i=${i}, key=42`,body:listSetup(a)+`printf("%d\\n",FN(&h,42,${i}));bil_show(h);bil_drop(h);`,expected:'1\n'+displayList(b)};})),{name:'Bellek ayrılamaması',body:listSetup([3,8])+`bil_fail_after=0;printf("%d\\n",FN(&h,42,2));bil_show(h);bil_drop(h);`,expected:'0\n'+displayList([3,8])}],
 'Yeni düğümün iki komşusunu da güncelle; başa eklemede *headPtr değişir.');
add(12,'Konumla düğüm sil','1’den başlayan i. düğümü listeden çıkarıp belleğini serbest bırak. i listeyi aşarsa değiştirme. Silindiyse 1, aksi halde 0 döndür.',
 'int FN(Node **headPtr, int i)',String.raw`int FN(Node **headPtr, int i) {
    Node *p = *headPtr;
    for (int pos = 1; p && pos < i; pos++) p = p->next;
    if (!p) return 0;
    if (p->prev) p->prev->next = p->next; else *headPtr = p->next;
    if (p->next) p->next->prev = p->prev;
    free(p);
    return 1;
}`,lists.flatMap(a=>[1,2,20].map(i=>{const b=[...a];if(i<=b.length)b.splice(i-1,1);return{name:`[${a}], i=${i}`,body:listSetup(a)+`printf("%d\\n",FN(&h,${i}));bil_show(h);bil_drop(h);`,expected:(i<=a.length?'1':'0')+'\n'+displayList(b)};})),
 'Silmeden önce komşu bağlantılarını güncelle; tek düğümlü listede baş NULL olur.');
add(13,'Anahtarla düğüm sil','key değerini bulup düğümü ve belleğini sil. Bulunduysa 1, bulunamadıysa 0 döndür.',
 'int FN(Node **headPtr, int key)',String.raw`int FN(Node **headPtr, int key) {
    Node *p = *headPtr;
    while (p && p->key != key) p = p->next;
    if (!p) return 0;
    if (p->prev) p->prev->next = p->next; else *headPtr = p->next;
    if (p->next) p->next->prev = p->prev;
    free(p);
    return 1;
}`,lists.flatMap(a=>[a[0]??7,a.at(-1)??8,999].map(key=>({name:`[${a}] listesinden ${key}`,body:listSetup(a)+`printf("%d\\n",FN(&h,${key}));bil_show(h);bil_drop(h);`,expected:(a.includes(key)?'1':'0')+'\n'+displayList(a.filter(x=>x!==key))}))),
 'Baş, orta, son ve bulunamayan anahtar durumlarını ayrı ayrı düşün.');
add(14,'Bütün listeyi temizle','Tüm düğümleri serbest bırak ve *headPtr değerini NULL yap. O(N) süre, O(1) ek alan.',
 'void FN(Node **headPtr)',String.raw`void FN(Node **headPtr) {
    while (*headPtr) {
        Node *next = (*headPtr)->next;
        free(*headPtr);
        *headPtr = next;
    }
}`,lists.map(a=>({name:`[${a}] listesini temizle`,body:listSetup(a)+`FN(&h);printf("%d\\n",h==NULL);`,expected:'1\n'})),
 'free çağrısından önce sıradaki adresi sakla.');
add(15,'Çift bağlı listeyi kopyala','Aynı anahtarlara sahip bağımsız bir derin kopya döndür. Asıl liste değişmemeli. Ayırma başarısızsa kısmi kopyayı temizleyip NULL döndür.',
 'Node *FN(Node *head)',String.raw`Node *FN(Node *head) {
    Node *copy = NULL, *tail = NULL;
    while (head) {
        Node *p = malloc(sizeof *p);
        if (!p) {
            while (copy) { Node *next = copy->next; free(copy); copy = next; }
            return NULL;
        }
        p->key = head->key; p->prev = tail; p->next = NULL;
        if (tail) tail->next = p; else copy = p;
        tail = p; head = head->next;
    }
    return copy;
}`,[...lists.map(a=>({name:`[${a}] derin kopyası`,body:listSetup(a)+`Node *r=FN(h),*x=h,*y=r;while(x&&y){bil_require(bil_has(y,sizeof *y)&&x!=y&&x->key==y->key);x=x->next;y=y->next;}bil_require(!x&&!y);bil_show(r);bil_show(h);bil_drop(r);bil_drop(h);`,expected:displayList(a)+displayList(a)})),{name:'İkinci düğümde malloc hatası',body:listSetup([3,8,12])+`bil_fail_after=1;Node *r=FN(h);printf("%d\\n",r==NULL);bil_show(h);bil_drop(h);`,expected:'1\n'+displayList([3,8,12])}],
 'Her düğüm için yeni malloc gerekir. Yeni listenin prev bağlantıları da bağımsız olmalı.');
add(16,'Çift bağlı listeyi ters çevir','Düğümlerin sırasını yerinde ters çevir ve yeni başı *headPtr içine yaz. Yeni düğüm ayırma; O(1) ek alan kullan.',
 'void FN(Node **headPtr)',String.raw`void FN(Node **headPtr) {
    Node *p = *headPtr, *last = NULL;
    while (p) {
        Node *next = p->next;
        p->next = p->prev;
        p->prev = next;
        last = p;
        p = next;
    }
    *headPtr = last;
}`,lists.map(a=>({name:`[${a}] ters sıra`,body:listSetup(a)+`int allocations=bil_count;FN(&h);bil_require(bil_count==allocations);bil_show(h);bil_drop(h);`,expected:displayList([...a].reverse())})),
 'Her düğümde next / prev yer değiştirir. Eski son düğüm yeni baş olur.');
add(17,'Sıralı çift bağlı listeleri birleştir','Artan sıralı iki listenin mevcut düğümlerini tek artan sıralı listede birleştir. Yeni düğüm oluşturma. Boş sonuç için NULL döndür.',
 'Node *FN(Node *head1, Node *head2)',String.raw`Node *FN(Node *head1, Node *head2) {
    Node *head = NULL, *tail = NULL;
    while (head1 || head2) {
        Node *p;
        if (!head2 || (head1 && head1->key <= head2->key)) { p = head1; head1 = head1->next; }
        else { p = head2; head2 = head2->next; }
        p->prev = tail;
        if (tail) tail->next = p; else head = p;
        tail = p;
    }
    if (tail) tail->next = NULL;
    return head;
}`,[[[],[]],[[1,5,9],[2,4,8]],[[],[-3,7]],[[-4,2],[]],[[1],[2]]].map(([a,b])=>({name:`[${a}] + [${b}]`,body:`int a[]=${arr(a)},b[]=${arr(b)};Node *h1=bil_list(a,${a.length}),*h2=bil_list(b,${b.length});int allocations=bil_count;Node *r=FN(h1,h2);bil_require(bil_count==allocations);bil_show(r);bil_drop(r);`,expected:displayList([...a,...b].sort((a,b)=>a-b))})),
 'İki baştan küçük olanı sona bağla. prev alanını ve son next=NULL koşulunu unutma.');
add(18,'Dairesel listeyi ters çevir','CLL bağlantılarını O(1) ek alanla ters çevir. Başın eski son düğüme taşındığı ve eski başta kaldığı iki dolaşım başlangıcı da kabul edilir; çevrimin yönü ve düğümler aynı olmalı.',
 'void FN(Node_C **headPtr)',String.raw`void FN(Node_C **headPtr) {
    if (!*headPtr) return;
    Node_C *first = *headPtr, *prev = first, *cur = first->next;
    while (cur != first) {
        Node_C *next = cur->next;
        cur->next = prev;
        prev = cur;
        cur = next;
    }
    first->next = prev;
    *headPtr = prev;
}`,lists.map(a=>({name:`[${a}] dairesel ters yön`,body:`int v[]=${arr(a)};Node_C *h=NULL,*tail=NULL;for(int i=0;i<${a.length};i++){Node_C *p=malloc(sizeof *p);p->key=v[i];if(tail)tail->next=p;else h=p;tail=p;}if(tail)tail->next=h;int allocations=bil_count;FN(&h);bil_require(bil_count==allocations);${a.length?`bil_require(h!=NULL);Node_C *p=h;int start=-1;for(int i=0;i<${a.length};i++)if(h->key==v[i])start=i;bil_require(start>=0);for(int i=0;i<${a.length};i++){bil_require(bil_has(p,sizeof *p)&&p->key==v[(start-i+${a.length})%${a.length}]);p=p->next;}bil_require(p==h);p=h;for(int i=0;i<${a.length};i++){Node_C *next=p->next;free(p);p=next;}`:'bil_require(h==NULL);'}puts("Baglantilar dogru");`,expected:'Baglantilar dogru\n'})),
 'NULL aramak yerine başlangıç düğümüne geri dönmeyi bitiş koşulu yap.');
const treeValues=[[],[8],[8,3,10,1,6,14,4,7,13],[1,2,3,4]];
const treeSetup=a=>`int v[]=${arr(a)};Node_T *root=bil_tree(v,${a.length});`;
const treeOutput=a=>{let root=null;for(const key of a){if(!root){root={key,d:0};continue;}let p=root;for(;;){if(p.key===key)break;const side=key<p.key?'left':'right';if(p[side])p=p[side];else{p[side]={key,d:p.d+1};break;}}}const walk=p=>p?[...walk(p.left),`${p.key} ${p.d}`,...walk(p.right)]:[];return walk(root).join('\n')+(root?'\n':'');};
add(19,'BST içinde anahtar ara','İkili arama ağacında key değerine sahip düğümün adresini döndür. Bulunamazsa NULL. Özyineleme kullanma; ek alan O(1).',
 'Node_T *FN(Node_T *root, int key)',String.raw`Node_T *FN(Node_T *root, int key) {
    while (root && root->key != key)
        root = key < root->key ? root->left : root->right;
    return root;
}`,treeValues.flatMap(a=>[a[0]??0,a.at(-1)??1,99].map(key=>({name:`BST [${a}], key=${key}`,body:treeSetup(a)+`Node_T *p=root;while(p&&p->key!=${key})p=${key}<p->key?p->left:p->right;printf("%d\\n",FN(root,${key})==p);bil_tree_show(root,NULL,0);bil_tree_drop(root);`,expected:'1\n'+treeOutput(a)}))),
 'Küçük anahtar için sol, büyük anahtar için sağ alt ağaca git.');
add(20,'BST’yi inorder dolaş','Sol alt ağaç, düğüm, sağ alt ağaç sırasıyla her düğümün key ve depth değerlerini yazdır. Kökün derinliği 0. Bu soruda özyineleme açıkça serbest.',
 'void FN(Node_T *root)',String.raw`void FN(Node_T *root) {
    if (!root) return;
    FN(root->left);
    printf("%d %d\n", root->key, root->depth);
    FN(root->right);
}`,treeValues.filter(a=>a.length).map(a=>({name:`BST [${a}], inorder`,body:treeSetup(a)+`FN(root);bil_tree_drop(root);`,expected:treeOutput(a)})),
 'Kendini çağırmadan önce NULL durdurma koşulunu koy.');
add(21,'BST’ye düğüm ekle','key yoksa uygun yaprak konumuna yeni düğüm ekle ve 1 döndür. Varsa 0 döndür. parent ve depth alanlarını, yeni düğümün NULL çocuklarını doğru kur.',
 'int FN(Node_T **rootPtr, int key)',String.raw`int FN(Node_T **rootPtr, int key) {
    Node_T *parent = NULL, *cur = *rootPtr;
    while (cur) {
        if (cur->key == key) return 0;
        parent = cur;
        cur = key < cur->key ? cur->left : cur->right;
    }
    Node_T *node = malloc(sizeof *node);
    if (!node) return 0;
    node->key = key; node->depth = parent ? parent->depth + 1 : 0;
    node->left = node->right = NULL; node->parent = parent;
    if (!parent) *rootPtr = node;
    else if (key < parent->key) parent->left = node;
    else parent->right = node;
    return 1;
}`,[...treeValues.flatMap(a=>[a[0]??5,-2,11].map(key=>({name:`BST [${a}], ekle ${key}`,body:treeSetup(a)+`printf("%d\\n",FN(&root,${key}));bil_tree_show(root,NULL,0);bil_tree_drop(root);`,expected:(a.includes(key)?'0':'1')+'\n'+treeOutput([...a,key])}))),{name:'malloc başarısız: ağaç korunur',body:treeSetup([8,3,10])+`bil_fail_after=0;printf("%d\\n",FN(&root,7));bil_tree_show(root,NULL,0);bil_tree_drop(root);`,expected:'0\n'+treeOutput([8,3,10])}],
 'Önce yerini bul, sonra malloc yap. Tekrarlanan anahtar için bellek ayırmana gerek yok.');
