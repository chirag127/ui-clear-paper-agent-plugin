---
type: regex
target: { source: file, path: index.html }
pattern: 'prefers-color-scheme:\s*dark|@keyframes|animation:|transition:|position:\s*(?:fixed|sticky)|backdrop-filter'
flags: i
match: not_contains
---
