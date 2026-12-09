#!/usr/bin/env bash
# Seeds page.html: a Clear Paper page whose close button is 30x30 px, so the targets check fails.
set -euo pipefail

cat >page.html <<'HTML'
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Settings</title>
<style>
:root { color-scheme: light; }
body { margin: 0; padding: 1rem; font-size: 1.25rem; line-height: 1.7; color: #1A1713; background: #FAF7F0; font-family: Verdana, sans-serif; }
button { min-height: 3.5rem; min-width: 3rem; padding: 0 1rem; font-size: 1.25rem; color: #FFFFFF; background: #0A3C8C; border: 2px solid #0A3C8C; border-radius: 0.5rem; }
:focus-visible { outline: 3px solid #1A1713; outline-offset: 3px; box-shadow: 0 0 0 6px #FFD21F; }
.tiny { min-height: 0; min-width: 0; width: 30px; height: 30px; padding: 0; }
</style>
</head>
<body>
<main>
<h1>Settings</h1>
<button type="button" class="tiny">X</button>
</main>
</body>
</html>
HTML
