"""Build-only: fonttools[woff]==4.69.1; preserve OFL and avoid its reserved name."""
from fontTools.ttLib import TTFont
from fontTools import version
from pathlib import Path
import hashlib,json

root=Path(__file__).resolve().parent.parent
assert version=='4.69.1'
originals={'Regular':'ba711a3085ff9f27440b6b9c4550cfc47c97bf36591d5da958b975bb3add8c1a','SemiBold':'f78048030eab62e860efa39a0df79e2e5581bf122eb95b9bc42c0b8a4988d205'}
records=[]
for weight in ['Regular','SemiBold']:
    source=root/'public/fonts'/('IBMPlexSans-'+weight+'.woff2')
    target=root/'public/fonts'/('CrestReportSans-'+weight+'.ttf')
    assert hashlib.sha256(source.read_bytes()).hexdigest()==originals[weight]
    font=TTFont(source,recalcTimestamp=False)
    font.flavor=None
    names={1:'Crest Report Sans',3:'CrestReportSans;1.0;'+weight,4:'Crest Report Sans '+weight,6:'CrestReportSans-'+weight,16:'Crest Report Sans',18:'Crest Report Sans '+weight}
    for entry in font['name'].names:
        if entry.nameID in names:
            entry.string=names[entry.nameID].encode(entry.getEncoding())
    font.save(target)
    records.append({'source':source.relative_to(root).as_posix(),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'target':target.relative_to(root).as_posix(),'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'bytes':target.stat().st_size})
print(json.dumps({'tool':'fonttools[woff]==4.69.1','license':'SIL OFL 1.1; original copyright and licensing metadata retained','fonts':records},indent=2))
