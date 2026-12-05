export const finalDocuments = [
  ...[3,4,5,6,7].map(n=>`Exercises_0${n}.pdf`),
  ...[7,8,9,10,11,12,13,15,16,17,18,19,20].map(n=>`Lecture_Notes_${String(n).padStart(2,'0')}.pdf`),
];
export const lectureTitles = {
  1:'Unix ve sistem programlama',2:'Linux temelleri',3:'Joker karakterler ve düzenli ifadeler',
  4:'Bash betiklerine giriş',5:'Koşullar, döngüler ve diziler',6:'Bash fonksiyonları ve süreçler',
  7:'C diline giriş',8:'C kontrol yapıları',9:'Fonksiyonlar ve saklama sınıfları',
  10:'Diziler ve karakter dizileri',11:'İşaretçiler',12:'C karakter ve metin işlevleri',
  13:'Yapılar, union ve enum',15:'Dinamik bellek yönetimi',16:'Veri yapıları',
  17:'Süreçler',18:'Sinyaller',19:'Pipe ve yönlendirme',20:'POSIX thread’leri',
};
export const finalTopics = [
  {id:'c-basics',title:'C temelleri',notes:[7,8,9],sets:[],summary:'Türler, scanf / printf, koşullar, döngüler, fonksiyonlar, kapsam ve saklama sınıfları.'},
  {id:'arrays',title:'Diziler ve metinler',notes:[10,12],sets:['Exercises 3'],summary:'Çok boyutlu diziler, karakter dizileri, string.h ve ctype.h işlevleri.'},
  {id:'pointers',title:'İşaretçiler',notes:[11],sets:['Exercises 4','Exercises 5'],summary:'Adresler, işaretçi aritmetiği, işaretçi dizileri, fonksiyon işaretçileri ve argv.'},
  {id:'structures',title:'Yapılar ve türler',notes:[13],sets:[],summary:'struct, typedef, union, enum, bellek hizalama ve önişlemci.'},
  {id:'memory',title:'Dinamik bellek',notes:[15],sets:['Exercises 6'],range:[1,8],summary:'malloc, calloc, realloc, free; değişken satırlı matrisler ve üç boyutlu diziler.'},
  {id:'structures-dynamic',title:'Listeler ve ağaçlar',notes:[16],sets:['Exercises 6'],range:[9,21],summary:'Çift ve dairesel bağlı listeler, stack, queue, BST, ekleme, silme ve dolaşma.'},
  {id:'processes',title:'Süreçler ve sinyaller',notes:[17,18],sets:['Exercises 7'],range:[1,5],summary:'fork, exec, wait / waitpid, süreç grupları, sigaction, alarm ve sinyal maskeleri.',native:true},
  {id:'pipes',title:'Pipe ile haberleşme',notes:[19],sets:['Exercises 7'],range:[3,8],summary:'read / write, EOF, pipe uçları, dup2 ve birden fazla süreç arasında veri aktarımı.',native:true},
  {id:'threads',title:'Pthread ile paralel hesaplama',notes:[20],sets:['Exercises 7'],range:[9,9],summary:'pthread_create, argüman yapıları, pthread_join; matris toplama ve çarpma.',native:true},
];
