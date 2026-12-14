/**
 * 使用隐藏 iframe 按 1:1 物理厘米尺寸打印排版结果，避免 window.open 被拦截或 DPI 缩放失真
 */
export function printLayoutImage(
  imageUrl: string,
  widthCm: number,
  heightCm: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1000);
    };

    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      cleanup();
      reject(new Error('无法创建打印上下文'));
      return;
    }

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>打印证件照</title>
    <style>
      @page {
        size: ${widthCm}cm ${heightCm}cm;
        margin: 0;
      }
      html, body {
        margin: 0;
        padding: 0;
        width: ${widthCm}cm;
        height: ${heightCm}cm;
        background: #ffffff;
      }
      img {
        display: block;
        width: ${widthCm}cm;
        height: ${heightCm}cm;
        object-fit: contain;
      }
    </style>
  </head>
  <body>
    <img id="print-target" src="${imageUrl}" alt="证件照打印" />
  </body>
</html>`;

    doc.open();
    doc.write(html);
    doc.close();

    const img = doc.getElementById('print-target') as HTMLImageElement | null;
    const triggerPrint = () => {
      win.addEventListener('afterprint', cleanup, { once: true });
      window.setTimeout(() => {
        try {
          win.focus();
          win.print();
          resolve();
        } catch (err) {
          cleanup();
          reject(err);
        }
      }, 100);
    };

    if (img && !img.complete) {
      img.onload = triggerPrint;
      img.onerror = () => {
        cleanup();
        reject(new Error('打印图片加载失败'));
      };
    } else {
      triggerPrint();
    }
  });
}
