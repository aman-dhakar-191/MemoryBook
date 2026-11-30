# MemoryBook sticker style

This guide is how to draw new stickers that match MemoryBook's built-in set. Paste the whole file into any AI chat, or use the prompt at the end. The guide is self-contained.

## What a sticker is

- One inline SVG with no external files, images, scripts, `<foreignObject>` or event handlers.
- Flat vector art in a cosy hand-made scrapbook look: soft colours, a dark brown outline and rounded joins. It never uses gradients, drop shadows or photo textures.
- One object, one word or one decoration per sticker. It sits on a transparent background, so the page paper shows through.

## Canvas and size

- Give it a `viewBox` sized to the object, with whole numbers between about 40 and 260 on each side. Common sizes are `0 0 100 100` for a round or square object, `0 0 120 76` for a wide one, and `0 0 76 110` for a tall one.
- Put `width="100%" height="100%"` on the root `<svg>`, because the app sizes it.
- Leave 2 to 8 units of empty space around the drawing so strokes aren't clipped.
- Also choose a default size on the page in pixels, as `w` and `h`. Keep it at the same ratio as the viewBox and between 40 and 240 px. Most are 80 to 130 px. Tapes are 170 × 40, and word labels are about 180 to 230 × 62 to 72.

## Lines

- The outline colour is ink `#3B2F2A`, a warm dark brown. Never use pure black.
- The main outline is `stroke-width` 2.5 to 3.5, and detail lines are 1.5 to 2.5.
- Always use `stroke-linejoin="round"`, and `stroke-linecap="round"` on open lines.
- Some stickers have no outline and use a darker tone of their own colour instead: the star, sun, flower, moon and crown. For example, a fill of `#F7D774` gets a stroke of `#C99A2E`.

## Palette

Use these colours. Each pair is a fill with its darker stroke or shade.

| Use | Fill | Darker |
|---|---|---|
| Ink (outlines, eyes, text) | `#3B2F2A` | (none) |
| Paper / cream | `#F3EDE3`, `#F8F1E4` | `#E7DCCB` |
| Pink | `#F4A6C0`, `#F7C4D4` | `#C8668A` |
| Rose / heart | `#D9577A`, `#E86A86` | (none) |
| Coral / red | `#F28B82`, `#E4574A` | `#A8362C` |
| Brick | `#C8553D` | `#A6402B`, `#6E2A1C` |
| Butter yellow | `#F7D774`, `#FDD663`, `#FCE883` | `#C99A2E` |
| Sun orange | `#F7C548` | `#E39B2D` |
| Kraft / tan | `#D2B48C`, `#E3B576`, `#F2C48D` | `#B8854A`, `#8B6B52` |
| Mint | `#9ED9C3`, `#8FC9A8`, `#A9D8BD` | (none) |
| Leaf green | `#7DB36E`, `#9CCB8E`, `#81C995` | `#4E7A4A`, `#5E8C5A` |
| Sky blue | `#8AB4F8`, `#A8D4F0`, `#DCE6F2` | `#8FB3D6` |
| Dusty blue | `#6F8FAF`, `#7A9CB8` | `#5E7F99`, `#3E5C76` |
| Lavender | `#C9B6F2` | `#B07AA1` |
| Brass / gold | `#D9B26A`, `#E9C98B`, `#E8C66A` | `#C9A24A` |
| Teal | `#2F6F6A` | (none) |

Use 2 to 4 colours per sticker, plus ink and white.

## Shading and details

- For a highlight, use a short white curved line or small dot at 60 to 80% opacity on the upper left of round shapes, such as balloons, cherries or a camera lens.
- For cheeks on faces, use small pink circles (`#F4A6C0`) at 60% opacity.
- Draw faces with ink dot eyes, each with a tiny white catch-light dot, and a small curved smile.
- Hearts are a favourite accent, used small inside other stickers: envelope, coffee, home.
- Don't use filters, blur, `<image>` or gradients.

## Kinds of sticker

1. **Washi tape:** a torn-edged strip, 200 × 48 viewBox, filled at 0.88 opacity, with an optional repeating pattern overlay of white stripes, white dots or a faint grid. The path is below.
2. **Word label:** a 240 × 80 tag with pointed ends, a solid colour fill, a dashed white inner line at 70% white and 5 5 dashes, and one or two words in a display font.
3. **Drawn object:** a simple flat drawing, mostly symmetrical, with a slight hand-drawn wobble welcome.
4. **Doodle:** an ink or single-colour line, such as an arrow, circle scribble or sparkles. It has no fill.

## Text in stickers

The fonts are Caveat, Pacifico, Dancing Script, Amatic SC, Special Elite, Playfair Display and Inter. Use one per sticker, centred with `text-anchor="middle"`, weight 700 for script fonts. Keep words short, three words at most, in lowercase or Title Case. Use all caps only with Amatic SC or Special Elite.

## Naming

- **`id`:** short kebab-case, unique, describing the object, such as `ice-cream`, `paws` or `label-forever`. Tapes start `tape-` and word labels start `label-`.
- **`label`:** the name shown in the picker, in sentence case: "Ice cream", "Paw prints".

## How a sticker is added to the app

Add an entry to `STICKER_DEFS` in `src/lib/stickers.jsx`, written in JSX with camelCase attributes (`strokeWidth`, `strokeLinejoin`). `ink` is a constant equal to `#3B2F2A`.

```jsx
{
  id: 'cherries', label: 'Cherries', w: 84, h: 90,
  render: () => (
    <svg viewBox="0 0 84 90" width="100%" height="100%" strokeLinecap="round" strokeLinejoin="round">
      ...
    </svg>
  ),
},
```

A sticker with editable words adds `editable: true` and `defaultText: () => 'Note'`, and reads the words from `el?.text` in `render: el => (...)`.

## Examples

**Cat (drawn object with a face):**

```svg
<svg viewBox="0 0 100 92" width="100%" height="100%" stroke-linejoin="round" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg">
  <path d="M14 40 L16 6 L38 24 C46 21 54 21 62 24 L84 6 L86 40 C90 66 72 86 50 86 C28 86 10 66 14 40 Z" fill="#F2C48D" stroke="#3B2F2A" stroke-width="3"/>
  <path d="M22 16 L24 30 L32 24 Z M78 16 L76 30 L68 24 Z" fill="#F4A6C0"/>
  <circle cx="36" cy="50" r="5" fill="#3B2F2A"/><circle cx="64" cy="50" r="5" fill="#3B2F2A"/>
  <circle cx="38" cy="48" r="1.6" fill="#fff"/><circle cx="66" cy="48" r="1.6" fill="#fff"/>
  <path d="M46 60 L54 60 L50 65 Z" fill="#D9577A"/>
  <path d="M50 65 C48 70 42 71 40 68 M50 65 C52 70 58 71 60 68" fill="none" stroke="#3B2F2A" stroke-width="2"/>
  <path d="M8 56 L28 60 M8 66 L28 64 M92 56 L72 60 M92 66 L72 64" stroke="#3B2F2A" stroke-width="1.6" opacity=".7"/>
  <circle cx="26" cy="64" r="5" fill="#F4A6C0" opacity=".6"/><circle cx="74" cy="64" r="5" fill="#F4A6C0" opacity=".6"/>
</svg>
```

**Word label ("forever"):**

```svg
<svg viewBox="0 0 240 80" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
  <path d="M14 8 H226 L238 40 L226 72 H14 L2 40 Z" fill="#E9C98B"/>
  <path d="M20 15 H220 L229 40 L220 65 H20 L11 40 Z" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2" stroke-dasharray="5 5"/>
  <text x="120" y="52" text-anchor="middle" font-family="Dancing Script" font-size="38" font-weight="700" fill="#3B2F2A">forever</text>
</svg>
```

**Washi tape (pink, striped):**

```svg
<svg viewBox="0 0 200 48" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="p-pink" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="7" height="14" fill="rgba(255,255,255,.45)"/>
    </pattern>
  </defs>
  <path d="M4 3 L10 0 L16 4 L22 1 L196 2 L200 8 L195 14 L200 21 L196 28 L200 35 L196 42 L200 48 L6 47 L0 41 L5 34 L0 27 L5 20 L0 13 Z" fill="#F4A6C0" opacity=".88"/>
  <path d="M4 3 L10 0 L16 4 L22 1 L196 2 L200 8 L195 14 L200 21 L196 28 L200 35 L196 42 L200 48 L6 47 L0 41 L5 34 L0 27 L5 20 L0 13 Z" fill="url(#p-pink)"/>
</svg>
```

A pattern `id` must be unique per sticker, for example `p-<sticker id>`.

## Ready-to-paste prompt

> Draw [N] new stickers for my photo-album app, MemoryBook, in its sticker style. The subjects are [list them].
>
> Rules:
> - Each sticker is one self-contained inline SVG: flat vector art in a cosy hand-made scrapbook look, on a transparent background.
> - Never use gradients, shadows, filters, `<image>`, `<foreignObject>`, scripts or external files.
> - Set `viewBox` to the object's size, with whole numbers between 40 and 260 on each side and 2 to 8 units of padding. Put `width="100%" height="100%"` on the root `<svg>`.
> - Outlines are warm ink `#3B2F2A` (never black) at stroke-width 3, with details at 2, round joins and round caps. Some stickers use a darker tone of their own fill as the outline instead.
> - Use 2 to 4 colours from this palette plus white:
>   - pink `#F4A6C0`, rose `#D9577A`, coral `#F28B82`, red `#E4574A`
>   - brick `#C8553D`, butter `#F7D774`, sun `#F7C548`, gold `#D9B26A`, tan `#E3B576`, cream `#F3EDE3`
>   - mint `#8FC9A8`, leaf `#7DB36E`, sky `#8AB4F8`, dusty blue `#6F8FAF`, lavender `#C9B6F2`
>   - shades `#C99A2E`, `#4E7A4A`, `#8FB3D6`, `#A8362C`
> - For highlights, use a small white curved line at 70% opacity on the upper left. Faces have ink dot eyes with a white catch-light and pink cheeks at 60% opacity.
> - Word stickers use the 240×80 tag shape `M14 8 H226 L238 40 L226 72 H14 L2 40 Z`, with a dashed white inner line and one display font: Caveat, Pacifico, Dancing Script, Amatic SC, Special Elite or Playfair Display.
> - For each sticker, give a kebab-case `id`, a sentence-case `label`, a default on-page size `w`×`h` in px (40 to 240, same ratio as the viewBox) and the SVG.
> - Also give each one as a JSX entry for `STICKER_DEFS`, with camelCase attributes and `ink` for `#3B2F2A`.
