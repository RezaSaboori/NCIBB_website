ATLAS_BUNDLE_PATH = "js/assets/bundle/bundle.js"

_UNBUNDLED_ENTRY = b'<script data-main="js/main" src="js/require.js"></script>'
_BUNDLED_ENTRY = b'<script data-main="js/assets/bundle/bundle" src="js/require.js"></script>'
_BUNDLED_COMMENT = b"<!-- " + _BUNDLED_ENTRY + b"-->"


def use_atlas_bundle(html):
    # The installed Atlas page ships with two alternative RequireJS entry points.
    if _UNBUNDLED_ENTRY in html and _BUNDLED_COMMENT in html:
        return html.replace(_UNBUNDLED_ENTRY, b"", 1).replace(_BUNDLED_COMMENT, _BUNDLED_ENTRY, 1)
    return html
