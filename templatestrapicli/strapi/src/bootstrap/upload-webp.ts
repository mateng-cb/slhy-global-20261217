/**
 * R2 + UPLOAD_PROVIDER=r2-webp 时，上传转 WebP。
 */

import type { Core } from '@strapi/strapi';
import fs from 'fs-extra';
import path from 'path';
import sharp from 'sharp';

const WEBP_COMPATIBLE_FORMATS = new Set(['jpeg', 'png', 'webp', 'tiff', 'avif']);
const DEFAULT_UPLOAD_BREAKPOINTS = {
  large: 1000,
  medium: 750,
  small: 500,
};
const THUMBNAIL_RESIZE_OPTIONS = {
  width: 245,
  height: 156,
  fit: 'inside' as const,
};

function bytesToKbytes(size: number) {
  return size ? size / 1000 : 0;
}

async function readStreamToBuffer(stream: AsyncIterable<Buffer | Uint8Array>) {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function toWebpName(name: string) {
  if (!name || typeof name !== 'string') return name;
  return name.replace(/\.[^.]+$/i, '') + '.webp';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getSharpInstance(file: any) {
  if (file.filepath) {
    return sharp(file.filepath);
  }
  return sharp(await readStreamToBuffer(file.getStream()));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getFileFormat(file: any) {
  try {
    const image = await getSharpInstance(file);
    const metadata = await image.metadata();
    return metadata.format;
  } catch {
    return undefined;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function createWebpVariant(
  file: any,
  {
    name,
    hash,
    resizeOptions,
    rotate = false,
    quality = 82,
  }: {
    name: string;
    hash: string;
    resizeOptions?: sharp.ResizeOptions;
    rotate?: boolean;
    quality?: number;
  }
) {
  const image = await getSharpInstance(file);

  if (rotate) {
    image.rotate();
  }
  if (resizeOptions) {
    image.resize(resizeOptions);
  }

  const tmpDir = file.tmpWorkingDirectory || process.cwd();
  const filePath = path.join(tmpDir, `${hash}.webp`);
  const info = await image.webp({ quality }).toFile(filePath);

  return {
    ...file,
    name: toWebpName(name),
    hash,
    ext: '.webp',
    mime: 'image/webp',
    filepath: filePath,
    getStream: () => fs.createReadStream(filePath),
    width: info.width ?? file.width,
    height: info.height ?? file.height,
    size: bytesToKbytes(info.size),
    sizeInBytes: info.size,
  };
}

export function patchUploadImageManipulationForWebp(strapi: Core.Strapi) {
  const uploadConfig = strapi.config.get('plugin::upload') || {};
  const providerOptions = (uploadConfig as { providerOptions?: { webpQuality?: number } }).providerOptions || {};
  const useR2Webp = process.env.UPLOAD_PROVIDER === 'r2-webp';

  if (!useR2Webp) return;

  const imageService = strapi.plugin('upload').service('image-manipulation') as {
    optimize: (file: unknown) => Promise<unknown>;
    generateThumbnail: (file: unknown) => Promise<unknown>;
    generateResponsiveFormats: (file: unknown) => Promise<unknown[]>;
    __r2WebpPatched?: boolean;
  };
  if (!imageService || imageService.__r2WebpPatched) return;

  const quality = Number(process.env.R2_WEBP_QUALITY || providerOptions.webpQuality || 82) || 82;

  imageService.optimize = async (file) => {
    const format = await getFileFormat(file);
    if (!format || !WEBP_COMPATIBLE_FORMATS.has(format)) {
      return file;
    }

    const settings = (await strapi.plugin('upload').service('upload').getSettings()) || {};
    return createWebpVariant(file, {
      name: (file as { name: string }).name,
      hash: (file as { hash: string }).hash,
      rotate: settings.autoOrientation === true,
      quality: settings.sizeOptimization === false ? 100 : quality,
    });
  };

  imageService.generateThumbnail = async (file) => {
    const f = file as { width?: number; height?: number; name: string; hash: string };
    if (
      f.width &&
      f.height &&
      (f.width > THUMBNAIL_RESIZE_OPTIONS.width || f.height > THUMBNAIL_RESIZE_OPTIONS.height)
    ) {
      return createWebpVariant(file, {
        name: `thumbnail_${f.name}`,
        hash: `thumbnail_${f.hash}`,
        resizeOptions: THUMBNAIL_RESIZE_OPTIONS,
        quality,
      });
    }
    return null;
  };

  imageService.generateResponsiveFormats = async (file) => {
    const settings = (await strapi.plugin('upload').service('upload').getSettings()) || {};
    if (!settings.responsiveDimensions) return [];

    const breakpoints = strapi.config.get('plugin::upload.breakpoints', DEFAULT_UPLOAD_BREAKPOINTS) as Record<
      string,
      number
    >;
    const f = file as { width?: number; height?: number; name: string; hash: string };
    const width = f.width || 0;
    const height = f.height || 0;

    return Promise.all(
      Object.keys(breakpoints).map(async (key) => {
        const breakpoint = breakpoints[key];
        if (!(breakpoint < width || breakpoint < height)) {
          return undefined;
        }

        return {
          key,
          file: await createWebpVariant(file, {
            name: `${key}_${f.name}`,
            hash: `${key}_${f.hash}`,
            resizeOptions: {
              width: breakpoint,
              height: breakpoint,
              fit: 'inside',
            },
            quality,
          }),
        };
      })
    );
  };

  imageService.__r2WebpPatched = true;
}
