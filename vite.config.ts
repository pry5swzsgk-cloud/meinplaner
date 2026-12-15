import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * `npm run build:datei` baut meinplaner als eine einzige HTML-Datei: Skript, Styles und Schriften stecken mit drin
 * (das Icon steht schon als data-URI in index.html). Die Datei läuft per Doppelklick im Browser, ohne Server und ohne Node.js.
 */
function einzelDatei(): Plugin {
  return {
    name: 'meinplaner-einzeldatei',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') return;
      let text = String(html.source);

      for (const [name, teil] of Object.entries(bundle)) {
        if (teil.type === 'chunk') {
          // „</script“ im Code würde das Skript-Element vorzeitig schließen.
          const code = teil.code.replace(/<\/script/gi, '<\\/script');
          const tag = new RegExp(`<script[^>]*src="[^"]*${escape(name)}"[^>]*></script>`);
          if (!tag.test(text)) this.error(`Skript ${name} nicht in index.html gefunden`);
          text = text.replace(tag, () => `<script type="module">${code}</script>`);
          delete bundle[name];
        } else if (name.endsWith('.css')) {
          const tag = new RegExp(`<link[^>]*href="[^"]*${escape(name)}"[^>]*>`);
          if (!tag.test(text)) this.error(`Styles ${name} nicht in index.html gefunden`);
          text = text.replace(tag, () => `<style>${String(teil.source)}</style>`);
          delete bundle[name];
        }
      }

      const rest = Object.keys(bundle).filter((n) => n !== 'index.html');
      if (rest.length) this.error(`Nicht eingebettet: ${rest.join(', ')}`);

      html.source = text;
      html.fileName = 'meinplaner.html';
    },
  };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default defineConfig(({ mode }) => {
  const datei = mode === 'datei';
  return {
    plugins: [react(), datei && einzelDatei()],
    server: { port: 5173, strictPort: true },
    base: datei ? './' : '/',
    build: datei
      ? {
          outDir: 'fertig',
          emptyOutDir: true,
          assetsInlineLimit: () => true,
          cssCodeSplit: false,
          modulePreload: false,
          rolldownOptions: { output: { codeSplitting: false } },
        }
      : {},
  };
});
