"""Symbols shared by Cookie Paradise Travel's route maps."""

SHIP_SYMBOL = '''<g id="cruise-ship" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M-7 1V-5H7V1M-3-5V-9H2V-5" stroke="#206879" stroke-width="2.5"/>
<path d="M-13 1H13L8 8H-8Z" fill="#206879"/>
<path d="M-13 11Q-9 8-5 11Q0 14 5 11Q9 8 13 11" stroke="#206879" stroke-width="2"/>
</g>'''


def ship_marker(x, y):
    return (f'<g transform="translate({x:.1f} {y:.1f})" aria-hidden="true">'
            '<circle cy="1" r="16" fill="#f9f6ef"/>'
            '<use href="#cruise-ship"/></g>')
