// Convert local files to page pixels. No network upload happens in this module.
const MAX_INPUT = 12 * 1024 * 1024;
const MAX_PAGES = 6;
const LONG_EDGE = 2200;

function surface(width,height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', {alpha:false});
  context.fillStyle = 'white';
  context.fillRect(0,0,canvas.width,canvas.height);
  return canvas;
}

function page(canvas) {
  return {canvas, covers:[]};
}

export function release(pages) {
  for (const {canvas} of pages) canvas.width = canvas.height = 0;
}

async function readPdf(file, signal) {
  const pdf = await import('/vendor/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.mjs';
  signal.throwIfAborted();
  const task = pdf.getDocument({
    data:await file.arrayBuffer(), isEvalSupported:false,
    cMapUrl:'/vendor/cmaps/', cMapPacked:true, standardFontDataUrl:'/vendor/standard_fonts/',
    wasmUrl:'/vendor/wasm/', iccUrl:'/vendor/iccs/', verbosity:0,
    maxImageSize:48000000, stopAtErrors:true, enableXfa:false
  });
  const cancel = () => { void task.destroy(); };
  signal.addEventListener('abort',cancel,{once:true});
  const pages = [];
  try {
    const doc = await task.promise;
    if (doc.numPages > MAX_PAGES) throw Error('many');
    if (!doc.numPages) throw Error('invalid');
    for (let i=1; i<=doc.numPages; i++) {
      signal.throwIfAborted();
      const sheet = await doc.getPage(i);
      const original = sheet.getViewport({scale:1});
      const scale = LONG_EDGE / Math.max(original.width,original.height);
      const viewport = sheet.getViewport({scale});
      const canvas = surface(viewport.width, viewport.height);
      await sheet.render({canvasContext:canvas.getContext('2d'), viewport, background:'white'}).promise;
      sheet.cleanup();
      pages.push(page(canvas));
    }
    return pages;
  } catch (err) {
    release(pages);
    if (err.name === 'PasswordException') throw Error('locked');
    throw err;
  } finally {
    signal.removeEventListener('abort',cancel);
    if (!signal.aborted) await task.destroy();
  }
}

export async function loadPages(file, signal) {
  if (!file?.size) throw Error('invalid');
  if (file.size > MAX_INPUT) throw Error('size');
  const header = new Uint8Array(await file.slice(0,16).arrayBuffer());
  const magic = String.fromCharCode(...header);
  signal.throwIfAborted();
  if (magic.startsWith('%PDF-')) return readPdf(file,signal);
  const jpeg = header[0] === 255 && header[1] === 216 && header[2] === 255;
  const png = header[0] === 137 && magic.slice(1,4) === 'PNG';
  const webp = magic.startsWith('RIFF') && magic.slice(8,12) === 'WEBP';
  if (!jpeg && !png && !webp) throw Error('format');
  const image = await createImageBitmap(file,{imageOrientation:'from-image'});
  try {
    signal.throwIfAborted();
    const scale = Math.min(1, LONG_EDGE / Math.max(image.width,image.height));
    const canvas = surface(image.width*scale,image.height*scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return [page(canvas)];
  } finally {
    image.close();
  }
}

// Paint opaque rectangles onto the same raster used for preview and transmission.
// The underlying PDF, hidden text, original filename and photo metadata are never sent.
export function paint(target, page, pending=null) {
  const {canvas, covers} = page;
  target.width = canvas.width;
  target.height = canvas.height;
  const ctx = target.getContext('2d');
  ctx.drawImage(canvas,0,0);
  ctx.fillStyle = '#172e37';
  for (const box of pending ? [...covers,pending] : covers) {
    ctx.fillRect(box.x,box.y,box.w,box.h);
  }
}

export async function encodePages(pages, signal) {
  const target = document.createElement('canvas');
  try {
    // Keep the JSON body below 4.1 MB, including Base64 overhead. Never silently omit a page.
    for (const quality of [.91,.82,.70]) {
      const frames = [];
      let bytes = 0;
      for (const page of pages) {
        signal.throwIfAborted();
        paint(target,page);
        const blob = await new Promise(resolve=>target.toBlob(resolve,'image/jpeg',quality));
        if (!blob || blob.type !== 'image/jpeg') throw Error('invalid');
        bytes += blob.size;
        if (bytes > 2999900) break;
        const data = await new Promise((resolve,reject)=>{
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = () => reject(Error('invalid'));
          reader.readAsDataURL(blob);
        });
        frames.push(data);
      }
      if (frames.length === pages.length) return frames;
    }
    throw Error('large');
  } finally {
    target.width = target.height = 0;
  }
}
