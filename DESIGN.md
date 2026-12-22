# Radiohop site design
Taken from the app (`Theme.swift`, `GlobeShaders.metal`, the intro film). Dark only, like the app.

## Color
- ink #07070D: page background
- raised #12111C: cards
- text #F4F2F8: headings and body
- secondary #C9C6D8: supporting text
- amber #FFA62B: links, accents, the dots on the globe
- hairline rgba(255,255,255,.14): borders

## Type
System font (SF on Apple devices). Headlines 44–92px, bold, tight tracking. Body 18px. Lines up to 62ch.

## Space and shape
8px scale, 120px between sections (80 on phones), 1080px content width. Bento tiles 28px radius. Frosted 52px top bar.

## Imagery
A live WebGL globe (`globe.js`) with the app's map and city data, scroll-driven like the intro film, with a static picture when motion is reduced. Real screenshots. No station logos or station names. No emoji.
