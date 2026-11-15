"""Subsets the settings menus' two typefaces (both SIL Open Font License) into small WOFF2 files.

    python3 tools/fonts/subset-brush-fonts.py <dir with the source TTFs>

Sources: github.com/google/fonts, ofl/caveat/Caveat[wght].ttf (its Bold, 700) for the brush page titles and
ofl/montserrat/Montserrat[wght].ttf (variable, every weight) for the plates' type; see
THIRD_PARTY_NOTICES/brush-menu-fonts.md. Needs fonttools and brotli (pip install fonttools brotli).

Keeps Latin with accents, punctuation, arrows and the few symbols the settings screens write (brush-menu.ts and the
screens built on it), so the files stay small. Writes public/fonts/brush/*.woff2.
"""
import pathlib, sys
from fontTools import subset
from fontTools.varLib import instancer
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/fonts/brush'
RANGES = [(0x20, 0x7E), (0xA0, 0x17F), (0x2010, 0x2027), (0x2030, 0x203A), (0x2190, 0x2199), (0x2212, 0x2212)]

def save(font, out_name, keep):
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['kern', 'liga', 'calt', 'tnum', 'lnum']
    options.hinting = False
    options.name_IDs = ['*']
    options.notdef_outline = True
    sub = subset.Subsetter(options)
    sub.populate(unicodes=sorted(keep))
    sub.subset(font)
    subset.save_font(font, str(OUT / out_name), options)
    print(f'{out_name}: {(OUT / out_name).stat().st_size // 1024} KB')

def main(src_dir: pathlib.Path):
    keep = set()
    for a, b in RANGES:
        keep.update(range(a, b + 1))
    OUT.mkdir(parents=True, exist_ok=True)
    caveat = TTFont(str(next(src_dir.glob('Caveat*VariableFont_wght.ttf'))))
    save(instancer.instantiateVariableFont(caveat, {'wght': 700}), 'caveat-700.woff2', keep)
    save(TTFont(str(next(src_dir.glob('Montserrat-VariableFont_wght.ttf')))), 'montserrat-var.woff2', keep)

if __name__ == '__main__':
    main(pathlib.Path(sys.argv[1]))
