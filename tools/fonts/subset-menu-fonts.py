"""Subsets the menus' two typefaces (both SIL Open Font License) into small WOFF2 files.

    python3 tools/fonts/subset-menu-fonts.py <dir with the source TTFs>

Sources: github.com/google/fonts, ofl/michroma/Michroma-Regular.ttf and
ofl/zenkakugothicnew/ZenKakuGothicNew-{Regular,Medium,Bold}.ttf (see THIRD_PARTY_NOTICES/menu-fonts.md).
Needs fonttools and brotli (pip install fonttools brotli).

Keeps Latin (with accents), the punctuation, arrows and shapes the menus use, all kana, and exactly the
kanji found in the menu sources below, so adding Japanese to a menu means re-running this. Writes
public/fonts/menu/*.woff2 and public/fonts/menu/subset.json (the kept code points; src/menu-fonts.test.ts
checks every character in the menu sources is among them).
"""
import json, pathlib, sys
from fontTools import subset

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/fonts/menu'
# Files whose strings reach the menus' type.
SOURCES = ['src/game-front-end.ts', 'src/tour-results.ts', 'src/live-rankings.ts', 'src/surf-roster.ts', 'src/break-profile.ts', 'src/free-surf-chart.ts', 'src/free-surf-height-modal.ts', 'src/player-select.ts', 'src/front-menus.css', 'src/tour-results.css', 'src/ride-finish-hud.ts', 'src/heat-wave-ledger.ts', 'src/ride-finish.css']
RANGES = [(0x20, 0x7E), (0xA0, 0x17F), (0x2BB, 0x2BC), (0x2010, 0x2027), (0x2030, 0x203A), (0x2190, 0x2199),
          (0x25A0, 0x25FF), (0x266A, 0x266B), (0x3000, 0x303F), (0x3040, 0x309F), (0x30A0, 0x30FF)]
FONTS = [('Michroma-Regular.ttf', 'michroma-400.woff2'),
         ('ZenKakuGothicNew-Regular.ttf', 'zen-kaku-gothic-new-400.woff2'),
         ('ZenKakuGothicNew-Medium.ttf', 'zen-kaku-gothic-new-500.woff2'),
         ('ZenKakuGothicNew-Bold.ttf', 'zen-kaku-gothic-new-700.woff2')]

def main(src_dir: pathlib.Path):
    keep = set()
    for a, b in RANGES:
        keep.update(range(a, b + 1))
    for name in SOURCES:
        keep.update(ord(c) for c in (ROOT / name).read_text(encoding='utf-8') if ord(c) > 0x7E and c.isprintable())
    OUT.mkdir(parents=True, exist_ok=True)
    for src_name, out_name in FONTS:
        src = next(src_dir.glob(f'*{src_name}'))
        options = subset.Options()
        options.flavor = 'woff2'
        options.layout_features = ['kern', 'liga', 'palt', 'vert']
        options.hinting = False
        options.name_IDs = ['*']
        options.notdef_outline = True
        font = subset.load_font(str(src), options)
        sub = subset.Subsetter(options)
        sub.populate(unicodes=sorted(keep))
        sub.subset(font)
        subset.save_font(font, str(OUT / out_name), options)
        print(f'{out_name}: {(OUT / out_name).stat().st_size // 1024} KB')
    (OUT / 'subset.json').write_text(json.dumps({'note': 'Code points kept in the menu fonts (tools/fonts/subset-menu-fonts.py).',
                                                 'codepoints': sorted(keep)}, separators=(',', ':')) + '\n')

if __name__ == '__main__':
    main(pathlib.Path(sys.argv[1]))
