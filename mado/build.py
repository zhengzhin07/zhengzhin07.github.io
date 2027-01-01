"""Build both source formats for jinsb from identical, editable JavaScript."""
import base64, hashlib, json, pathlib
root = pathlib.Path(__file__).resolve().parent
meta = json.loads((root/'package.json').read_text())
icon = base64.b64encode((root/'icon.png').read_bytes()).decode('ascii')
pkg = dict(meta, script=(root/'tweak.js').read_text())
def write(name, obj):
    data = (json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    (root/name).write_bytes(data)
    return hashlib.sha256(data).hexdigest()
filename = 'packages/{id}-{version}.json'.format(**meta)
(root/'packages').mkdir(exist_ok=True)
sha = write(filename, pkg)
base = dict(name='Mado · Zhengzhin', description=meta['description'])
entry = {k:v for k,v in meta.items() if k!='prefs'}
write('repo.json', dict(base, icon='icon.png',
    packages=[dict(entry,file=filename,sha256=sha,icon='icon.png')]))
write('stable.json', dict(base,icon='data:image/png;base64,'+icon,iconData=icon,
    packages=[dict(pkg,iconData=icon)]))
print(filename, sha)
