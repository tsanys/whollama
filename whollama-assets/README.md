# Aset Whollama

- `web/`: salin isinya ke root situs (folder public), lalu tempel `head.html` ke dalam `<head>`.
- `logo/`: SVG logo (light, dark, mono). Teks sudah jadi path, tidak perlu font.
- `png/`: versi PNG transparan, untuk README atau npm.
- `cli/`: banner terminal.

```js
import { banner } from "./banner.mjs";
console.error(banner({ stream: process.stderr, version: "1.0.0" }));
```

Font wordmark: JetBrains Mono (SIL OFL).
