"""Run the vendored, local Instagram caption/humanization tools; no network."""
import json, sys, importlib.util
sys.dont_write_bytecode = True
from pathlib import Path
root=Path(__file__).resolve().parent.parent/'config/instagram-agent-skill/skills'
def load(name,path):
 spec=importlib.util.spec_from_file_location(name,path);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
human=load('ig_human',root/'ig-human/humanize.py')
# detect.py imports its sibling humanize module.
sys.path.insert(0,str(root/'ig-human'))
detect=load('ig_detect',root/'ig-human/detect.py')
caption=load('ig_caption',root/'ig-caption/caption.py')
payload=json.load(sys.stdin);lex=human.load_lexicon()
# Clean generated hooks only. Never rewrite canonical facts, URLs or attribution.
for key,value in payload['draft'].items():
 if key in ['instagram','tiktok','twitter']:
  value,_=human.pass_invisible(value,lex);value,_=human.pass_typographic(value,lex);value,_=human.pass_lexical(value,lex);payload['draft'][key]=value.strip()
checks=caption.analyse(payload['caption'],keywords=payload.get('keywords',['browser games'])) if payload.get('caption') else None
scores,overall,verdict=detect.run(payload.get('caption') or payload['draft']['instagram'],lex)
print(json.dumps({'draft':payload['draft'],'caption':checks,'human':{'score':overall,'verdict':verdict,'checks':scores}}))
