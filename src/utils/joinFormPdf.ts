import jsPDF from 'jspdf';

export const JOIN_FORM_PAGE_1_URL = '/assets/aistudio/Club_Form_1.jpg_dfd8deb7.jpeg';
export const JOIN_FORM_PAGE_2_URL = '/assets/aistudio/Club_Form_2.jpg_8a210a26.jpeg';

async function loadImageAsDataUrl(
  url: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load form image: ${url}`);
  }
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read form image'));
    reader.readAsDataURL(blob);
  });

  const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = () => reject(new Error('Failed to decode form image'));
    img.src = dataUrl;
  });

  return { dataUrl, ...dimensions };
}

/**
 * Generates and downloads a crisp 2-page print-ready A4 PDF containing
 * both pages of the official Bondhon 2017 New Member Join Form.
 */
export async function downloadJoinFormPdf(): Promise<void> {
  const [page1, page2] = await Promise.all([
    loadImageAsDataUrl(JOIN_FORM_PAGE_1_URL),
    loadImageAsDataUrl(JOIN_FORM_PAGE_2_URL),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 6;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2;

  const placeFitted = (img: { dataUrl: string; width: number; height: number }) => {
    const ratio = Math.min(maxW / img.width, maxH / img.height);
    const drawW = img.width * ratio;
    const drawH = img.height * ratio;
    const x = (pageWidth - drawW) / 2;
    const y = (pageHeight - drawH) / 2;
    doc.addImage(img.dataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
  };

  placeFitted(page1);
  doc.addPage('a4', 'portrait');
  placeFitted(page2);

  doc.save('Bondhon_2017_New_Member_Join_Form.pdf');
}

export function triggerImageDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
