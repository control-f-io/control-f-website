#!/usr/bin/env python3
"""Reject decorative UI edge highlights in shared styles and page-local CSS."""
from html.parser import HTMLParser
from pathlib import Path
import re
import sys


class PageStyles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_style = False
        self.styles = []

    def handle_starttag(self, name, attrs):
        if name == 'style':
            self.in_style = True
        inline = dict(attrs).get('style')
        if inline:
            classes = ''.join('.' + item for item in dict(attrs).get('class', '').split())
            self.styles.append(f'{name}{classes} {{{inline}}}')

    def handle_endtag(self, name):
        if name == 'style':
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            self.styles.append(data)


RETIRED = re.compile(r'--glass-(?:edge\b|rim-)|\bcf-glass-rim\b|--notice-band\b|--btn-edge\b')
SIDE = re.compile(r'border-(?:left|right|inline-start|inline-end|top|bottom|block-start|block-end)$')
ACCENT = re.compile(r'--(?:feedback-error|accent(?:-ink)?|cf-(?:lime|glas|sky|violett))\b|#[\da-f]{3,8}\b|\b(?:red|lime|orange|blue)\b', re.I)
STRIPE = re.compile(r'(?:^|\s)(?:[2-9]\d*(?:\.\d+)?px|var\(--stroke-[248]\))\s+(?:solid|dashed|dotted)')
# Offset inset shadows can paint the same one-sided stripe as a border.
INSET_SIDE = re.compile(r'\binset\s+(?:0(?:px)?\s+-?[1-9][\d.]*px|-?[1-9][\d.]*px\s+0(?:px)?)\s+0(?:px)?(?:\s|$)', re.I)
THIN = re.compile(r'^(?:[1-8](?:\.\d+)?px|var\(--stroke-[1248]\))$')
RING = re.compile(r'(?:^|,|\binset)\s*0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+[1-9][\d.]*px', re.I)
CALLOUT = re.compile(r'(?:^|\b)(?:blockquote|callout|quote|notice|note|alert|ask)(?:--[\w-]+)?(?:$|::?(?:before|after|hover|active|focus-visible)$)', re.I)
SIDE_STROKE = re.compile(r'(?:^|\s)(?:solid|dashed|dotted|double|groove|ridge|inset|outset)(?:\s|$)', re.I)
RULE = re.compile(r'([^{}]+)\{([^{}]*)\}')
LAYERS = {'.cf-nav::after', '.cf-info-card--glass::before', '.cf-btn--glass::before',
          '.cf-notice::before', '.v2-iso-tab.is-active::after', '.cf-subdiv__cell::after'}


def findings(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    for selector, body in RULE.findall(css):
        selector = ' '.join(selector.split())
        props = dict((k.strip(), v.strip()) for k, sep, v in
                     (d.partition(':') for d in body.split(';')) if sep)
        pinned_strip = (props.get('position') == 'absolute'
                        and ('::before' in selector or '::after' in selector)
                        and any(THIN.fullmatch(props.get(k, '')) for k in ('width', 'height', 'inline-size', 'block-size'))
                        and any(k.startswith('inset') or k in ('top', 'left', 'bottom', 'right') for k in props))
        callout = any(CALLOUT.search(s.strip().replace('__', ' ')) for s in selector.split(','))
        for part in body.split(';'):
            prop, sep, value = part.strip().partition(':')
            if not sep:
                continue
            value = value.strip()
            decorative_layer = any(s.strip() in LAYERS for s in selector.split(','))
            if (RETIRED.search(part)
                or (prop == 'box-shadow' and (INSET_SIDE.search(value)
                    or (RING.search(value) and ACCENT.search(value) and ':focus' not in selector)))
                or (pinned_strip and prop in ('background', 'background-color', 'background-image')
                    and (ACCENT.search(value) or re.search(r'var\(--gradient-foil', value)))
                or (prop in ('border-image', 'border-image-source') and value != 'none')
                or (decorative_layer and prop in ('content','background','background-image') and value not in ('none','normal','transparent'))
                or (callout and SIDE.fullmatch(prop) and SIDE_STROKE.search(value)
                    and not re.match(r'^0(?:px)?\s', value))
                or (SIDE.fullmatch(prop) and ACCENT.search(value))
                or (re.fullmatch(r'border-(left|right|inline-start|inline-end)', prop)
                    and STRIPE.search(value) and 'CanvasText' not in value and 'ruler' not in selector)):
                yield f'{selector}: {part.strip()}'


def main():
    root = Path(__file__).resolve().parents[1] / 'design-system'
    errors = []
    for path in sorted(root.rglob('*')):
        if path.suffix not in ('.css','.html'):
            continue
        css = path.read_text()
        if path.suffix == '.html':
            page = PageStyles()
            page.feed(css)
            css = '\n'.join(page.styles)
        errors.extend(f'{path.relative_to(root)}: {issue}' for issue in findings(css))
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        return 1
    print('No decorative edge highlights in design-system CSS or HTML styles.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
