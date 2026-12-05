"""Validate Exercises 7 references in native Linux; every process owns a test session.

Run from Linux / WSL: python3 tests/native-linux.py
The website deliberately does not claim to run these programs in WASI.
"""
from pathlib import Path
import json
import os
import select
import signal
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tmp' / 'native-final'
OUT.mkdir(parents=True, exist_ok=True)
questions = json.loads((ROOT / 'data/questions.json').read_text(encoding='utf-8'))
native = [q for q in questions if q['mode'] == 'native']
wrapper = OUT / 'thread-count.c'
wrapper.write_text('''#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
static int count;
static void report(void){fprintf(stderr,"THREADS:%d\\n",count);}
int __real_pthread_create(pthread_t*,const pthread_attr_t*,void*(*)(void*),void*);
int __wrap_pthread_create(pthread_t *t,const pthread_attr_t *a,void*(*f)(void*),void *p){
 if(!count)atexit(report);count++;return __real_pthread_create(t,a,f,p);
}
''', encoding='utf-8')
executables = {}
for q in native:
    name = q['id']
    path = OUT / (name + '.c')
    path.write_text(q['answer'], encoding='utf-8')
    binary = OUT / name
    command = ['gcc', '-std=c11', '-Wall', '-Wextra', '-pthread', str(path), '-o', str(binary)]
    if name.startswith('c7-9'):
        command.extend([str(wrapper), '-Wl,--wrap=pthread_create'])
    result = subprocess.run(command, capture_output=True, text=True)
    assert result.returncode == 0, (name, result.stderr)
    executables[name] = str(binary)
print('Compiled all 12 native solutions.', flush=True)

def start(name, *args):
    return subprocess.Popen([executables[name], *map(str,args)], stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            start_new_session=True, text=True)

def cleanup(p):
    # This PGID belongs only to the subprocess created above (setsid).
    try:
        os.killpg(p.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    p.wait(timeout=3)

def run(name, args=(), text='', timeout=6):
    p = start(name, *args)
    try:
        out, err = p.communicate(text, timeout=timeout)
        assert p.returncode == 0, (name, p.returncode, out, err)
        return out, err
    finally:
        cleanup(p)

def line(p, timeout=3):
    ready, _, _ = select.select([p.stdout], [], [], timeout)
    assert ready, 'No output before deadline'
    return p.stdout.readline().strip()

# Timer reset, both signal types, and the exceptional exit status of 13.
p = start('c7-1')
try:
    time.sleep(0.15)
    os.kill(p.pid, signal.SIGINT)
    assert line(p) == str(signal.SIGINT)
    time.sleep(1.3)
    os.kill(p.pid, signal.SIGTSTP)
    assert line(p) == str(signal.SIGTSTP)
    since = time.monotonic()
    p.communicate(timeout=7)
    assert p.returncode == 13 and time.monotonic() - since >= 4.7
finally:
    cleanup(p)
print('PASS c7-1: signals reset timer, exit 13.', flush=True)

p = start('c7-2')
try:
    children_path = Path(f'/proc/{p.pid}/task/{p.pid}/children')
    deadline = time.monotonic()+3
    children = []
    while time.monotonic()<deadline:
        children = children_path.read_text().split()
        if len(children)==5:
            break
        time.sleep(0.03)
    assert len(children)==5, children
    os.kill(p.pid, signal.SIGTERM)
    assert 'SIGTERM' in line(p)
    assert p.poll() is None
    os.kill(p.pid, signal.SIGINT)
    out, err = p.communicate(timeout=5)
    assert p.returncode==0 and out.count('Biten cocuk:')==5, (out,err)
    assert not any(Path(f'/proc/{pid}').exists() for pid in children)
finally:
    cleanup(p)
print('PASS c7-2: five children, signals, reaping.', flush=True)

out,err = run('c7-3',text='abc\nhello world\n\n')
assert out=='cba\ndlrow olleh\n\n' and not err,(out,err)
p=start('c7-3')
try:
    p.stdin.write('signal\n');p.stdin.flush()
    assert line(p)=='langis'
    os.kill(p.pid,signal.SIGINT)
    p.communicate(timeout=3)
    assert p.returncode==0
finally:
    cleanup(p)
print('PASS c7-3: pipe framing, EOF, SIGINT.', flush=True)

folder=OUT/'fixtures'
folder.mkdir(exist_ok=True)
first=folder/'one.txt';second=folder/'two words.txt'
first.write_text('bir\n',encoding='utf-8');second.write_text('iki\n',encoding='utf-8')
out,err=run('c7-4',[first,second])
assert out=='bir\niki\n' and not err
out,err=run('c7-5',text=f'{folder}\n{first}\n')
expected=''.join(subprocess.check_output(['/bin/ls','-l',str(x)],text=True) for x in [folder,first])
assert out==expected and not err,(out,expected,err)
out,err=run('c7-6',[folder])
word_count=len(subprocess.check_output(['/bin/ls',str(folder)],text=True).split())
assert int(out)==word_count and not err
print('PASS c7-4/5/6: exec, sequential child, concurrent pipeline.', flush=True)

p=start('c7-7')
try:
    p.stdin.write('merhaba\n');p.stdin.flush()
    # Keep stdin open to exercise the alarm rather than EOF shutdown.
    time.sleep(0.3)
    os.kill(p.pid,signal.SIGINT)
    since=time.monotonic()
    p.wait(timeout=7)
    out=p.stdout.read();err=p.stderr.read()
    assert p.returncode==0 and sorted(out.splitlines())==['7','merhaba'] and not err,(out,err)
    assert time.monotonic()-since>=4.7
finally:
    cleanup(p)
print('PASS c7-7: two-hop pipe and alarm cleanup.', flush=True)

out,err=run('c7-8',text=str(folder)+'\n')
assert str(word_count) in out.splitlines() and 'Job is completed.' in out and not err,(out,err)
p=start('c7-8')
try:
    time.sleep(0.15)
    children=Path(f'/proc/{p.pid}/task/{p.pid}/children').read_text().split()
    assert len(children)==1
    os.kill(int(children[0]),signal.SIGTERM)
    p.stdin.close();p.stdin=None
    p.communicate(timeout=3)
    assert p.returncode==1
finally:
    cleanup(p)
print('PASS c7-8: nested pipeline, parent message, child SIGTERM.', flush=True)

for m,n,k in [(2,3,4),(1,1,1),(3,2,2)]:
    vals=list(range(2,2+m))
    out,err=run('c7-9a',[m,n,k],' '.join(map(str,vals))+'\n')
    assert list(map(int,out.split()))==[v for v in vals for _ in range(n*k)]
    assert err.strip()==f'THREADS:{m}',err
    for variant in ['b','c','d']:
        add=variant=='b'
        out,err=run('c7-9'+variant,[m,n] if add else [m,n,k])
        lines=out.splitlines()
        b_index=lines.index('B');c_index=lines.index('A+B' if add else 'AB')
        A=[list(map(int,s.split())) for s in lines[1:b_index]]
        B=[list(map(int,s.split())) for s in lines[b_index+1:c_index]]
        C=[list(map(int,s.split())) for s in lines[c_index+1:]]
        assert len(A)==m and all(len(r)==n for r in A)
        assert len(B)==(m if add else n) and all(len(r)==(n if add else k) for r in B)
        assert all(0<=v<=9 for r in A+B for v in r)
        expected=[[A[i][j]+B[i][j] for j in range(n)] for i in range(m)] if add else [
            [sum(A[i][z]*B[z][j] for z in range(n)) for j in range(k)] for i in range(m)]
        assert C==expected,(variant,C,expected)
        count=m*n if add else k if variant=='c' else m
        assert err.strip()==f'THREADS:{count}',err
print('PASS c7-9a/b/c/d: dimensions, results and exact thread counts (12 cases).', flush=True)
print('Native Linux validation passed.',flush=True)
