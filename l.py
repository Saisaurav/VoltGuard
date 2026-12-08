import re,os
t=open('device-api-bundle.txt',encoding='utf-8').read()
for m in re.finditer(r'^##### FILE: (.+?) #####\n(.*?)^##### END FILE #####$',t,re.S|re.M):
    p=os.path.join('device-api',m.group(1)); os.makedirs(os.path.dirname(p) or '.',exist_ok=True)
    open(p,'w',encoding='utf-8').write(m.group(2))