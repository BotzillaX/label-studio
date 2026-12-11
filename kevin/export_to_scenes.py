"""Turn a Label Studio JSON export (video project, see video-marker.xml) into a compact
scene list an AI editor can read without watching the video.

usage: python export_to_scenes.py export.json [out.md]

Box positions are percent of the frame (x, y = top-left corner), as Label Studio stores them.
Between two keyframes Label Studio interpolates linearly; we list the keyframes only.
"""
import json, sys
from collections import defaultdict


def t(sec):
    return f"{int(sec // 60)}:{sec % 60:05.2f}"


def main(src, dst=None):
    tasks = json.load(open(src, encoding='utf-8'))
    out = []
    for task in tasks:
        video = task.get('data', {}).get('video', '?')
        out.append(f"# {video}\n")
        anns = task.get('annotations') or []
        # autosaved drafts (no Submit needed) win when they are newer than the last submit;
        # export them with Label Studio's "drafts" serialization option so they carry 'result'
        drafts = [d for d in (task.get('drafts') or []) if isinstance(d, dict) and d.get('result')]
        newest = max(anns + drafts, key=lambda a: a.get('updated_at') or a.get('created_at') or '', default=None)
        if not newest:
            out.append('(not annotated yet)\n')
            continue
        if newest in drafts:
            out.append('(from autosaved draft)\n')
        res = newest.get('result', [])
        comments = defaultdict(list)
        for r in res:
            if r.get('type') == 'textarea' and r.get('from_name') == 'kommentar':
                comments[r['id']] += r['value'].get('text', [])
        fps = 60
        for r in res:
            if r.get('type') == 'textarea' and r.get('from_name') == 'notiz':
                out.append('Note: ' + ' '.join(r['value'].get('text', [])) + '\n')
        segs = [r for r in res if r.get('type') == 'timelinelabels']
        if segs:
            out.append('## Segments')
            for r in sorted(segs, key=lambda r: r['value']['ranges'][0]['start']):
                for rg in r['value']['ranges']:
                    c = ' | '.join(comments.get(r['id'], []))
                    out.append(f"- {t(rg['start'] / fps)}–{t(rg['end'] / fps)}  [{', '.join(r['value'].get('timelinelabels', []))}]"
                               + (f"  — {c}" if c else ''))
            out.append('')
        boxes = [r for r in res if r.get('type') == 'videorectangle']
        if boxes:
            out.append('## Objects (keyframes: time  x,y  w x h  in % of frame; "end" = track stops)')
            for r in boxes:
                seq = sorted(r['value'].get('sequence', []), key=lambda k: k['frame'])
                labels = ', '.join(r['value'].get('labels', [])) or 'object'
                c = ' | '.join(comments.get(r['id'], []))
                out.append(f"- **{labels}** ({t(seq[0]['time'])}–{t(seq[-1]['time'])})" + (f": {c}" if c else ''))
                for k in seq:
                    end = '' if k.get('enabled', True) else '  end'
                    out.append(f"    - {t(k['time'])}  {k['x']:.1f},{k['y']:.1f}  {k['width']:.1f} x {k['height']:.1f}{end}")
            out.append('')
    text = '\n'.join(out)
    if dst:
        open(dst, 'w', encoding='utf-8').write(text)
    else:
        print(text)


if __name__ == '__main__':
    main(*sys.argv[1:3])
