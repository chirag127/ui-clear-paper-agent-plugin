# Manifest V3 Clear Paper patterns

Concrete patterns for Chrome, Edge and Firefox Manifest V3 extensions.

## Minimal `manifest.json` structure

```json
{
  "manifest_version": 3,
  "name": "Example Reader",
  "version": "0.1.0",
  "description": "Applies readable typography on demand for the active tab.",
  "permissions": ["activeTab", "storage"],
  "action": {
    "default_title": "Example Reader: off",
    "default_popup": "popup.html"
  },
  "options_ui": {
    "page": "options.html",
    "open_in_tab": true
  },
  "side_panel": {
    "default_path": "sidepanel.html"
  }
}
```

Add `sidePanel` to `permissions` only if the extension actually ships a side
panel. Keep `host_permissions` empty unless background access to specific hosts
is genuinely needed.

## Offline fonts (`fonts.css`)

Bundle only weights `400` and `700` (skip italic files):

```css
@font-face {
  font-family: "Atkinson Hyperlegible";
  src: url("fonts/AtkinsonHyperlegible-Regular.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Atkinson Hyperlegible";
  src: url("fonts/AtkinsonHyperlegible-Bold.woff2") format("woff2");
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
```

## Toolbar action state (never colour alone)

```ts
async function setToolbarState(tabId: number, host: string, enabled: boolean): Promise<void> {
  await chrome.action.setTitle({
    tabId,
    title: `Example Reader: ${enabled ? 'on' : 'off'} for ${host}`,
  });
  await chrome.action.setBadgeText({ tabId, text: enabled ? 'ON' : '' });
  if (enabled) {
    // Clear Paper primary button pair: #FFFFFF on #0A3C8C (> 10:1)
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#0A3C8C' });
    await chrome.action.setBadgeTextColor({ tabId, color: '#FFFFFF' });
  }
}
```

## Side panel container queries

```css
.panel-root {
  container-type: inline-size;
  padding: var(--space-2);
}

.action-row {
  display: grid;
  gap: var(--space-2);
  grid-template-columns: 1fr;
}

@container (min-width: 30rem) {
  .action-row {
    grid-template-columns: 1fr 1fr;
  }
}
```

## Shadow-DOM widget injection

```ts
export function mountClearPaperWidget(anchor: Element, cssText: string): ShadowRoot {
  const host = document.createElement('div');
  host.setAttribute('data-clear-paper-widget', 'true');
  anchor.insertAdjacentElement('beforebegin', host);

  const shadow = host.attachShadow({ mode: 'open' });
  const reset = new CSSStyleSheet();
  reset.replaceSync(':host { all: initial; display: block; color-scheme: light; }');

  const theme = new CSSStyleSheet();
  theme.replaceSync(cssText);

  shadow.adoptedStyleSheets = [reset, theme];
  return shadow;
}
```

### Host `font-size: 62.5%` caveat

Because CSS `rem` resolves against the document's `<html>` element even inside
a shadow root, a host site setting `html { font-size: 62.5% }` (10px root) will
shrink `1.25rem` text from 20px down to 12.5px. Always test injected widgets on
a `62.5%` fixture page and report the computed pixel size.

## Pre-report checklist

1. Audit `popup.html`, `options.html` and `sidepanel.html` with
   `clear-paper-audit`.
2. Load the unpacked extension in Playwright and verify:
   - Zero DOM injection when toggled off.
   - Clean removal when toggled back off.
   - Visible focus rings on every Tab stop in popup, options and side panel.
3. Confirm no external CDN requests happen in the browser Network tab.
