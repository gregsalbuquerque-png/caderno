import path from 'node:path';
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { SECTIONS, type SectionKey } from '../../utils/sections';

const WIDTH = 1200;
const HEIGHT = 630;
const SITE_NAME = 'Caderno por Gregory de Albuquerque';

// Fontes embutidas: o servidor de build da Vercel não tem fontes serifadas instaladas.
const FONT_DIR = path.join(process.cwd(), 'node_modules/@expo-google-fonts/eb-garamond');
const FONT_FILES = [
  path.join(FONT_DIR, '400Regular/EBGaramond_400Regular.ttf'),
  path.join(FONT_DIR, '400Regular_Italic/EBGaramond_400Regular_Italic.ttf'),
];

type Props = { title: string; kicker: string; image?: string };

export async function getStaticPaths() {
  const paths: { params: { path: string }; props: Props }[] = [
    { params: { path: 'caderno' }, props: { title: SITE_NAME, kicker: 'ensaios · notas · poesias' } },
  ];

  for (const key of Object.keys(SECTIONS) as SectionKey[]) {
    const section = SECTIONS[key];
    const entries = await getCollection(key, ({ data }) => !data.draft);
    for (const entry of entries) {
      paths.push({
        params: { path: `${section.path}/${entry.slug}` },
        props: {
          title: entry.data.title,
          kicker: section.singular,
          image: entry.body.match(/!\[[^\]]*\]\((\/images\/[^)\s]+)\)/)?.[1],
        },
      });
    }
  }

  return paths;
}

async function photoCard(image: string) {
  const file = path.join(process.cwd(), 'public', image);
  const { width = 1, height = 1 } = await sharp(file).metadata();

  if (width / height >= 1.2) {
    return sharp(file).resize(WIDTH, HEIGHT, { fit: 'cover', position: 'top' });
  }

  // Fotos em pé aparecem inteiras, sobre uma versão desfocada delas mesmas.
  const background = await sharp(file).resize(WIDTH, HEIGHT).blur(28).modulate({ brightness: 0.7 }).toBuffer();
  const foreground = await sharp(file).resize({ height: HEIGHT }).toBuffer();
  return sharp(background).composite([{ input: foreground }]);
}

function wrap(text: string, maxChars: number) {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function textCard(title: string, kicker: string) {
  const size = title.length > 45 ? 68 : 88;
  const lines = wrap(title, size === 68 ? 34 : 26);
  const lineHeight = size * 1.15;
  const firstLine = 330 - ((lines.length - 1) * lineHeight) / 2;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="#f6f1e7"/>
    <rect x="36" y="36" width="${WIDTH - 72}" height="${HEIGHT - 72}" fill="none" stroke="#d8cdb4" stroke-width="2"/>
    <g font-family="EB Garamond" text-anchor="middle">
      <text x="600" y="130" font-size="30" letter-spacing="6" fill="#7d7263">${escapeXml(kicker.toUpperCase())}</text>
      ${lines
        .map((line, i) => `<text x="600" y="${firstLine + i * lineHeight}" font-size="${size}" fill="#2b2621">${escapeXml(line)}</text>`)
        .join('')}
      <text x="600" y="545" font-size="34" font-style="italic" fill="#7d7263">${SITE_NAME}</text>
    </g>
  </svg>`;

  const png = new Resvg(svg, {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'EB Garamond' },
  })
    .render()
    .asPng();

  return sharp(png);
}

export const GET: APIRoute<Props> = async ({ props }) => {
  const card = props.image ? await photoCard(props.image) : textCard(props.title, props.kicker);
  const jpg = await card.jpeg({ quality: 82 }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
