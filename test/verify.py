"""Run after node test/check.mjs build-qa. pip install shapely ezdxf pymupdf"""
import json,sys,io,zipfile,math
from pathlib import Path
import ezdxf,pymupdf as fitz
from shapely import Polygon,LinearRing,LineString,unary_union
from xml.etree import ElementTree as ET

folder=Path(sys.argv[1] if len(sys.argv)>1 else 'build-qa')
records=json.loads((folder/'geometry.json').read_text('utf-8'))
checked=set()
problems=[]
def check(test,msg):
    if not test: problems.append((name,msg))
def eq(x,y,tol=.001):
    return abs(x-y)<tol
for idx,r in enumerate(records):
    name=r['id']+'-'+str(idx%3)
    for p in r['parts']:
        faces=[Polygon(f['p'],f['holes']) for f in p['faces']]
        check(all(f.is_valid and f.area>0 for f in faces),'invalid face')
        if not all(f.is_valid for f in faces): continue
        overlap=sum(f.area for f in faces)-unary_union(faces).area
        check(abs(overlap)<.001,('overlap',overlap))
        poly=Polygon(p['cut'][0],p['cut'][1:])
        check(poly.is_valid and eq(poly.area,p['netArea'],.14),'contours')
        edges=[LineString(crease) for crease in p['folds']]
        check(eq(sum(e.length for e in edges),unary_union(edges).length),'duplicate crease')
        slits=[LineString(seg) for seg in p.get('slits',[])]
        lines=slits+edges+[poly.boundary]
        check(eq(sum(line.length for line in lines),unary_union(lines).length),'duplicate tooling')
        for e in edges+slits:
            check(poly.buffer(.0003).covers(e),'crease leaves the blank')
            check(poly.boundary.intersection(e).length<.001,'cut over crease')
    if r['id'] in checked:continue
    checked.add(r['id'])
    z=zipfile.ZipFile(folder/(r['id']+'.zip'))
    check(z.testzip() is None,'zip crc')
    doc=fitz.open(stream=z.read('die-1to1.pdf'),filetype='pdf')
    check(len(doc)==len(r['parts']),'pdf pages')
    check({v['name'] for v in doc.get_ocgs().values()}=={'CUT','CREASE'},'PDF OCG')
    a4=fitz.open(stream=z.read('sample-A4.pdf'),filetype='pdf')
    for page in a4:
        check(eq(page.rect.width*25.4/72,210) and eq(page.rect.height*25.4/72,297),'A4 media')
        check('100 mm' in page.get_text(),'A4 scale')
    for j,p in enumerate(r['parts']):
        base=f"{r['id']}-0{j+1}"
        w,h=p['b']['w'],p['b']['h']
        for suffix in ['-dimensions.svg','-die.svg']:ET.fromstring(z.read(base+suffix))
        tree=ET.fromstring(z.read(base+'-die.svg'))
        check(eq(float(tree.get('width')[:-2]),w+2) and eq(float(tree.get('height')[:-2]),h+2),'SVG size')
        check({g.get('id') for g in tree}=={'CUT','CREASE'},'SVG layers')
        check([v.get('d').endswith('Z') for v in tree[0]]==[True]*len(p['cut'])+[False]*len(p.get('slits',[])),'SVG CUT')
        import csv
        segments=list(csv.reader(z.read(base+'-coordinates.csv').decode('utf-8-sig').splitlines()))[1:]
        check(eq(sum(float(row[7]) for row in segments if row[0]=='CUT'),p['knife'],.004),'CSV knife')
        check(eq(sum(float(row[7]) for row in segments if row[0]=='CREASE'),p['crease'],.004),'CSV crease')
        dwg=ezdxf.read(io.StringIO(z.read(base+'-die.dxf').decode('ascii'),newline=None))
        check(dwg.units==4 and len(dwg.audit().errors)==0,'DXF audit')
        entities=list(dwg.modelspace())
        check({e.dxf.layer for e in entities}=={'CUT','CREASE'},'DXF layers')
        cuts=[e for e in entities if e.dxf.layer=='CUT']
        check(len(cuts)==len(p['cut'])+len(p.get('slits',[])) and sum(e.closed for e in cuts)==len(p['cut']),'DXF CUT')
        for layer,attr in [('CUT','knife'),('CREASE','crease')]:
            length=0
            for e in entities:
                if e.dxf.layer!=layer:continue
                pts=e.get_points('xy')
                length+=(LinearRing if e.closed else LineString)(pts).length
            check(eq(length,p[attr],.002),('DXF length',length,p[attr]))
        page=doc[j]
        check(eq(page.rect.width*25.4/72,w+20) and eq(page.rect.height*25.4/72,h+20),'pdf size')
        paths=page.get_drawings()
        check(len(paths)==len(p['cut'])+len(p['folds'])+len(p.get('slits',[])),'pdf entities')
        a=min(path['rect'].x0 for path in paths)
        b=max(path['rect'].x1 for path in paths)
        c=min(path['rect'].y0 for path in paths)
        d=max(path['rect'].y1 for path in paths)
        check(eq((b-a)*25.4/72,w,.005) and eq((d-c)*25.4/72,h,.005),'pdf geometry')
print(len(records),'geometry sets;',len(checked),'packages;',len(problems),'problems')
print(problems[:25])
sys.exit(bool(problems))
