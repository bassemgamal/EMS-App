import { apiFetch } from '@/utils/api';

export async function printArchiveDocument(documentId) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('يرجى السماح بالنوافذ المنبثقة لفتح المرفقات للطباعة.');
    return;
  }

  printWindow.document.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مرفقات المستند</title></head><body style="font-family:Segoe UI,Tahoma,Arial,sans-serif;padding:24px">جاري تجهيز المرفقات...</body></html>');
  const printUrls = [];
  let cleanupTimer = null;

  const cleanup = () => {
    if (cleanupTimer !== null) {
      clearInterval(cleanupTimer);
      cleanupTimer = null;
    }
    printUrls.forEach((url) => URL.revokeObjectURL(url));
    if (!printWindow.closed) {
      printWindow.close();
    }
  };

  try {
    const documentResponse = await apiFetch(`/api/archive/documents/${documentId}`);
    if (!documentResponse.ok) {
      const error = await documentResponse.json().catch(() => ({}));
      throw new Error(error.message || 'تعذر تحميل بيانات المرفقات.');
    }

    const { files } = await documentResponse.json();
    if (!Array.isArray(files) || files.length === 0) {
      throw new Error('لا توجد مرفقات لهذا المستند.');
    }

    const preparedFiles = await Promise.all(files.map(async (file) => {
      const isWordDocument = file.mime_type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const isPrintable = file.mime_type === 'application/pdf' || file.mime_type?.startsWith('image/');
      if (!isWordDocument && !isPrintable) {
        throw new Error(`نوع المرفق غير مدعوم: ${file.original_filename}`);
      }

      const endpoint = `/api/archive/documents/${documentId}/files/${file.file_id}${isWordDocument ? '/download' : ''}`;
      const fileResponse = await apiFetch(endpoint);
      if (!fileResponse.ok) {
        throw new Error(`تعذر تحميل المرفق: ${file.original_filename}`);
      }

      return { ...file, blob: await fileResponse.blob(), isWordDocument };
    }));

    const wordDocuments = preparedFiles.filter((file) => file.isWordDocument);
    wordDocuments.forEach((file) => {
      const url = URL.createObjectURL(file.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.original_filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });

    const printableFiles = preparedFiles.filter((file) => !file.isWordDocument);
    if (printableFiles.length === 0) {
      printWindow.close();
      alert('تم تنزيل مرفقات Word. لا توجد مرفقات PDF أو صور للطباعة المباشرة.');
      return;
    }

    const printDocument = printWindow.document;
    printDocument.open();
    printDocument.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مرفقات المستند</title><style>
      *,*::before,*::after{box-sizing:border-box}
      html,body{margin:0;padding:0;width:100%;background:#fff}
      .attachment{width:100%;height:100vh;display:flex;align-items:center;justify-content:center;overflow:hidden;break-after:page;page-break-after:always;break-inside:avoid;page-break-inside:avoid}
      .attachment:last-child{break-after:auto;page-break-after:auto}
      .attachment img{display:block;width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain}
      .attachment embed{width:100%;height:100%;}
    </style></head><body></body></html>`);
    printDocument.close();

    const loadPromises = printableFiles.map((file) => {
      const container = printDocument.createElement('div');
      container.className = 'attachment';
      const url = URL.createObjectURL(file.blob);
      printUrls.push(url);

      let element;
      if (file.mime_type === 'application/pdf') {
        element = printDocument.createElement('embed');
        element.type = 'application/pdf';
        element.src = url;
      } else {
        element = printDocument.createElement('img');
        element.alt = file.original_filename;
        element.src = url;
      }

      container.appendChild(element);
      printDocument.body.appendChild(container);

      if (file.mime_type === 'application/pdf') {
        return Promise.resolve();
      }
      return new Promise((resolve, reject) => {
        element.onload = resolve;
        element.onerror = () => reject(new Error(`تعذر فتح المرفق: ${file.original_filename}`));
      });
    });

    await Promise.all(loadPromises);

    const pageStyle = printDocument.createElement('style');
    pageStyle.textContent = `@page{size:auto;margin:0}`;
    printDocument.head.appendChild(pageStyle);

    await new Promise((resolve) => {
      printWindow.requestAnimationFrame(() => {
        printWindow.requestAnimationFrame(resolve);
      });
    });

    cleanupTimer = setInterval(() => {
      if (printWindow.closed) {
        cleanup();
      }
    }, 2000);
    printWindow.addEventListener('afterprint', cleanup, { once: true });
    printWindow.focus();
    printWindow.print();
  } catch (err) {
    cleanup();
    alert(err.message || 'تعذر تجهيز المرفقات للطباعة.');
  }
}
