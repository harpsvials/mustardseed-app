import os, re, subprocess, sys
SRC='/Users/wangxiaodong/Library/Mobile Documents/com~apple~CloudDocs/电子书/电子书籍/丁道尔'
OUT='_raw'
os.makedirs(OUT, exist_ok=True)
files=sorted(os.listdir(SRC))
res=[]
for f in files:
    if f.startswith('.'): continue
    stem=os.path.splitext(f)[0]
    dst=os.path.join(OUT, stem+'.txt')
    if os.path.exists(dst) and os.path.getsize(dst)>1000: 
        res.append((stem, os.path.getsize(dst))); continue
    ext=os.path.splitext(f)[1].lower()
    src=os.path.join(SRC,f)
    if ext in ('.doc','.docx'):
        r=subprocess.run(['textutil','-convert','txt','-output',dst,'-encoding','UTF-8',src],capture_output=True)
        if r.returncode!=0: print('FAIL',f,r.stderr.decode()[:200]); continue
    elif ext=='.pdf':
        import pymupdf
        d=pymupdf.open(src)
        parts=[]
        for p in d:
            parts.append(p.get_text())
        open(dst,'w',encoding='utf-8').write('\n'.join(parts))
    else:
        continue
    res.append((stem, os.path.getsize(dst)))
tot=0
for s,n in res:
    print('%-42s %8d' % (s[:42], n)); tot+=n
print('files',len(res),'bytes',tot)
