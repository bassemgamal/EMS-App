"use client";
import { useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import { printArchiveDocument } from '@/utils/printArchiveDocument';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import styles from './ArchivePanel.module.css';

const API_BASE = 'http://localhost:5001';

const getTodayDate = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
};

const CATEGORIES = [
  { value: 'identity-card', label: 'بطاقة الهوية' },
  { value: 'birth-certificate', label: 'شهادة الميلاد' },
  { value: 'military-status', label: 'الموقف من التجنيد' },
  { value: 'qualification', label: 'المؤهل العلمي' },
  { value: 'course', label: 'الدورة التدريبية' },
  { value: 'financial-declaration', label: 'إقرار الذمة المالية' },
  { value: 'appointment', label: 'قرار التعيين' },
  { value: 'insurance-card', label: 'البطاقة التأمينية' },
  { value: 'insurance-number', label: 'الرقم التأميني' },
  { value: 'work-system-65', label: 'قرار عمل بنظام الـ 65%' },
  { value: 'job-receipt', label: 'استلام وظيفة' },
  { value: 'transfer', label: 'النقل' },
  { value: 'secondment', label: 'الإعارة' },
  { value: 'delegation', label: 'الندب' },
  { value: 'separation', label: 'فصل من الخدمة' },
  { value: 'end-of-service', label: 'انتهاء الخدمة' },
  { value: 'resignation', label: 'الاستقالة' },
  { value: 'grade', label: 'الدرجة الوظيفية' },
  { value: 'performance', label: 'تقييم الأداء' },
  { value: 'reward', label: 'المكافأة' },
  { value: 'penalty', label: 'الجزاء' },
  { value: 'grade-seniority-promotion', label: 'ترقية بالأقدمية/المدة' },
  { value: 'grade-selection-promotion', label: 'ترقية بالاختيار' },
  { value: 'grade-qualification-settlement', label: 'تسوية مؤهل/درجة' },
  { value: 'leave', label: 'الإجازة' },
  { value: 'mission', label: 'المهمة الرسمية' },
  { value: 'absence', label: 'الغياب' },
  { value: 'other', label: 'أخرى' }
];

const CATEGORY_ABBR = {
  'identity-card': 'هوية',
  'birth-certificate': 'ميلاد',
  'military-status': 'تجنيد',
  'qualification': 'مؤهل',
  'course': 'دورة',
  'financial-declaration': 'ذمة',
  'appointment': 'تعيين',
  'insurance-card': 'تأمين',
  'insurance-number': 'تأميني',
  'work-system-65': 'نظام65',
  'job-receipt': 'استلام',
  'transfer': 'نقل',
  'secondment': 'إعارة',
  'delegation': 'ندب',
  'separation': 'فصل',
  'end-of-service': 'انتهاءخدمة',
  'resignation': 'استقالة',
  'grade': 'درجة',
  'performance': 'أداء',
  'reward': 'مكافأة',
  'penalty': 'جزاء',
  'grade-seniority-promotion': 'ترقيةأقدمية',
  'grade-selection-promotion': 'ترقيةاختيار',
  'grade-qualification-settlement': 'تسوية',
  'leave': 'إجازة',
  'mission': 'مهمة',
  'absence': 'غياب',
  'other': 'أخرى'
};

const randomDigits = (len = 6) => Math.floor(Math.random() * 10 ** len).toString().padStart(len, '0');

const generateArchiveNumber = (categoryCode, sourceModule, sourceRecordId) => {
  if (sourceRecordId) {
    const linked = getLinkedArchiveNumber(sourceModule, categoryCode, sourceRecordId);
    if (linked) return linked;
  }
  const abbr = CATEGORY_ABBR[categoryCode] || 'ARC';
  return `${abbr}-${randomDigits()}`;
};

const STATUS_LABELS = {
  draft: 'مسودة',
  'pending-review': 'في انتظار المراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
  archived: 'مؤرشف',
  deleted: 'محذوف'
};

const STATUS_COLORS = {
  draft: '#6b7280',
  'pending-review': '#d97706',
  approved: '#059669',
  rejected: '#dc2626',
  archived: '#2563eb',
  deleted: '#7f1d1d'
};

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({
  value,
  label
}));

const getLinkedArchiveNumber = (sourceModule, categoryCode, recordId) => {
  if (!recordId) return '';
  if (sourceModule === 'job-details' && categoryCode === 'work-system-65') {
    return `WORK65-${recordId}`;
  }
  if (sourceModule === 'transfers') {
    return `TRANSFER-${recordId}`;
  }
  if (sourceModule === 'grade-history') {
    return `GRADEHIST-${recordId}`;
  }
  if (sourceModule === 'qualifications') {
    return `QUAL-${recordId}`;
  }
  if (sourceModule === 'courses') {
    return `COURSE-${recordId}`;
  }
  if (sourceModule === 'performance') {
    return `PERFORMANCE-${recordId}`;
  }
  if (sourceModule === 'rewards') {
    return `REWARD-${recordId}`;
  }
  if (sourceModule === 'penalties') {
    return `PENALTY-${recordId}`;
  }
  if (sourceModule === 'financial-declarations') {
    return `FINDECL-${recordId}`;
  }
  if (sourceModule === 'leaves') {
    return `LEAVE-${recordId}`;
  }
  return '';
};

const formatDateDisplay = (dateStr) => {
  if (!dateStr) return '---';
  const d = new Date(dateStr);
  return isNaN(d) ? '---' : d.toLocaleDateString('ar-EG');
};

export default function ArchivePanel({
  categoryCode: presetCategory,
  sourceModule: presetSourceModule,
  sourceRecordId: presetSourceRecordId,
  open = true,
  loadOnMount = true,
  compactUpload = false,
  compactMode = 'create',
  existingDocument = null,
  onUploaded,
  onClose
}) {
  const pathname = usePathname();
  const { activeEmployee } = useEmployee();
  const { user, token, hasRole } = useAuth();
  const canWrite = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
  const canManage = hasRole(['MANAGER', 'ADMIN']);
  const linkedRecordArchiveNumber = getLinkedArchiveNumber(
    presetSourceModule,
    presetCategory,
    presetSourceRecordId || existingDocument?.source_record_id
  );
  const compactDocumentLabel = presetSourceModule === 'transfers'
    ? 'مستند الحالة الوظيفية'
    : presetSourceModule === 'grade-history'
      ? 'مستند حركة الدرجة'
      : presetSourceModule === 'qualifications'
        ? 'مستند المؤهل العلمي'
        : presetSourceModule === 'courses'
          ? 'مستند الدورة التدريبية'
            : presetSourceModule === 'performance'
              ? 'مستند تقييم الأداء'
              : presetSourceModule === 'rewards'
                ? 'مستند المكافأة'
                : presetSourceModule === 'penalties'
                  ? 'مستند الجزاء'
                  : presetSourceModule === 'financial-declarations'
                  ? 'إقرار الذمة المالية'
                  : presetSourceModule === 'leaves'
                    ? 'مستند الإجازة'
                    : 'قرار العمل';

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(compactUpload);
  const initialArchiveNumber = existingDocument?.archive_number
    || linkedRecordArchiveNumber
    || (!presetSourceRecordId && !existingDocument?.source_record_id
      ? generateArchiveNumber(presetCategory || '', presetSourceModule || '', '')
      : '');

  const [form, setForm] = useState({
    category_code: presetCategory || existingDocument?.category_code || '',
    source_module: presetSourceModule || existingDocument?.source_module || '',
    source_record_id: presetSourceRecordId || existingDocument?.source_record_id || '',
    title: '',
    document_date: existingDocument?.document_date
      ? String(existingDocument.document_date).slice(0, 10)
      : getTodayDate(),
    issuing_authority: '',
    archive_number: initialArchiveNumber,
    notes: ''
  });
  const [files, setFiles] = useState([]);

  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');

  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewFiles, setPreviewFiles] = useState([]);

  const employeeId = activeEmployee?.employee_id;
  const isArchivePage = pathname === '/archive';
  const showCategorySummary = isArchivePage
    || presetSourceModule === 'page'
    || presetSourceModule === 'appointments';
  const appointmentCategories = ['appointment', 'insurance-card', 'insurance-number', 'military-status']
    .map((value) => CATEGORIES.find((category) => category.value === value))
    .filter(Boolean);
  const uploadCategories = isArchivePage
    ? CATEGORIES
    : presetSourceModule === 'appointments'
      ? appointmentCategories
    : presetCategory
      ? CATEGORIES.filter(({ value }) => value === presetCategory)
      : presetSourceModule === 'page'
        ? CATEGORIES.filter(({ value }) => ['identity-card', 'birth-certificate'].includes(value))
        : CATEGORIES;

  const loadDocuments = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/archive/${employeeId}/documents`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(Array.isArray(data) ? data : (data.documents || []));
      } else {
        setDocuments([]);
        setError('تعذر تحميل بيانات الأرشيف.');
      }
    } catch {
      setDocuments([]);
      setError('تعذر الاتصال بالخادم لتحميل بيانات الأرشيف.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    if ((loadOnMount || showCategorySummary) && employeeId) loadDocuments();
  }, [employeeId, loadOnMount, loadDocuments, showCategorySummary]);

  const handleFileChange = (e) => {
    const newFiles = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...newFiles]);
    e.target.value = '';
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmitUpload = async (e) => {
    e.preventDefault();
    if (!employeeId) {
      alert('برجاء اختيار موظف أولاً.');
      return;
    }
    if (!form.category_code) {
      alert('التصنيف مطلوب.');
      return;
    }
    if (compactMode !== 'edit' && files.length === 0) {
      alert('برجاء إرفاق ملف واحد على الأقل.');
      return;
    }
    if (compactUpload && compactMode !== 'create' && !existingDocument) {
      alert('تعذر العثور على المستند المطلوب.');
      return;
    }
    if (
      compactUpload
      && compactMode === 'edit'
      && form.document_date === String(existingDocument.document_date || '').slice(0, 10)
      && (existingDocument.archive_number || !form.archive_number)
    ) {
      alert('لا توجد تعديلات جديدة لحفظها.');
      return;
    }
    setLoading(true);
    try {
      const resolvedArchiveNumber = form.archive_number || generateArchiveNumber(form.category_code, form.source_module, form.source_record_id);
      let res;
      if (compactUpload && compactMode === 'edit') {
        res = await apiFetch(`/api/archive/documents/${existingDocument.document_id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            archive_number: resolvedArchiveNumber,
            category_code: form.category_code,
            source_module: form.source_module,
            source_record_id: form.source_record_id,
            title: existingDocument.title || '',
            document_date: form.document_date,
            issuing_authority: existingDocument.issuing_authority || '',
            notes: existingDocument.notes || '',
            retention_until: existingDocument.retention_until || null
          })
        });
      } else {
        const formData = new FormData();
        files.forEach((f) => formData.append('files', f));
        let endpoint = `/api/archive/${employeeId}/documents`;
        if (compactUpload && compactMode === 'append') {
          endpoint = `/api/archive/documents/${existingDocument.document_id}/files`;
        } else {
          formData.append('category_code', form.category_code);
          formData.append('source_module', form.source_module);
          formData.append('source_record_id', form.source_record_id);
          formData.append('title', form.title);
          formData.append('document_date', form.document_date);
          formData.append('issuing_authority', form.issuing_authority);
          formData.append('archive_number', resolvedArchiveNumber);
          formData.append('notes', form.notes);
        }
        res = await fetch(`${API_BASE}${endpoint}`, {
          method: 'POST',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'Idempotency-Key': crypto.randomUUID()
          },
          body: formData
        });
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'فشل رفع المستند.');
        return;
      }

      alert(compactMode === 'edit' ? 'تم تعديل بيانات المستند.' : 'تم رفع المستند بنجاح.');
      setForm({
        category_code: presetCategory || '',
        source_module: presetSourceModule || '',
        source_record_id: presetSourceRecordId || '',
        title: '',
        document_date: getTodayDate(),
        issuing_authority: '',
        archive_number: linkedRecordArchiveNumber,
        notes: ''
      });
      setFiles([]);
      setUploadOpen(false);
      if (compactUpload) {
        await onUploaded?.();
        onClose?.();
      } else {
        await loadDocuments();
      }
    } catch (err) {
      alert('تعذر الاتصال بالخادم أثناء الرفع.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitDocument = async (documentId) => {
    if (!confirm('هل أنت متأكد من إرسال هذا المستند للمراجعة؟')) return;
    const res = await apiFetch(`/api/archive/documents/${documentId}/submit`, { method: 'POST' });
    if (res.ok) {
      alert('تم إرسال المستند للمراجعة.');
      await loadDocuments();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.message || 'فشل الإرسال.');
    }
  };

  const handleReview = async (documentId, decision) => {
    const reviewNotes = decision === 'reject' ? prompt('برجاء إدخال سبب الرفض:') : '';
    if (decision === 'reject' && !reviewNotes) return;
    const res = await apiFetch(`/api/archive/documents/${documentId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, review_notes: reviewNotes })
    });
    if (res.ok) {
      alert(`تم ${decision === 'approve' ? 'اعتماد' : 'رفض'} المستند.`);
      await loadDocuments();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.message || 'فشل المراجعة.');
    }
  };

  const handleArchive = async (documentId) => {
    if (!confirm('هل أنت متأكد من أرشفة هذا المستند نهائيا؟')) return;
    const res = await apiFetch(`/api/archive/documents/${documentId}/archive`, { method: 'POST' });
    if (res.ok) {
      alert('تم أرشفة المستند.');
      await loadDocuments();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.message || 'فشل الأرشفة.');
    }
  };

  const handleSoftDelete = async (documentId) => {
    if (!confirm('هل أنت متأكد من حذف هذا المستند (نقل إلى سلة المحذوفات)؟')) return;
    const res = await apiFetch(`/api/archive/documents/${documentId}`, { method: 'DELETE' });
    if (res.ok) {
      alert('تم نقل المستند إلى المحذوفات.');
      await loadDocuments();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.message || 'فشل الحذف.');
    }
  };

  const handleRestore = async (documentId) => {
    if (!confirm('هل أنت متأكد من استعادة هذا المستند؟')) return;
    const res = await apiFetch(`/api/archive/documents/${documentId}/restore`, { method: 'POST' });
    if (res.ok) {
      alert('تم استعادة المستند.');
      await loadDocuments();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.message || 'فشل الاستعادة.');
    }
  };

  const runBulkAction = async (action, eligibleDocs) => {
    if (eligibleDocs.length === 0) {
      alert('لا توجد مستندات مؤهلة لهذه العملية.');
      return;
    }
    const labels = { submit: 'إرسالها للمراجعة', review: 'اعتمادها', archive: 'أرشفتها' };
    if (!confirm(`هل أنت متأكد من ${labels[action]} جميع المستندات الظاهرة (${eligibleDocs.length}) مستندًا؟`)) return;
    setBulkLoading(true);
    let success = 0;
    let failed = 0;
    for (const doc of eligibleDocs) {
      try {
        let res;
        if (action === 'submit') {
          res = await apiFetch(`/api/archive/documents/${doc.document_id}/submit`, { method: 'POST' });
        } else if (action === 'review') {
          res = await apiFetch(`/api/archive/documents/${doc.document_id}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'approve', review_notes: '' })
          });
        } else if (action === 'archive') {
          res = await apiFetch(`/api/archive/documents/${doc.document_id}/archive`, { method: 'POST' });
        }
        if (res.ok) success += 1; else failed += 1;
      } catch {
        failed += 1;
      }
    }
    setBulkLoading(false);
    await loadDocuments();
    alert(`اكتملت العملية: نجح ${success} وفشل ${failed}.`);
  };

  const handleDownload = (documentId, fileId) => {
    window.location.href = `${API_BASE}/api/archive/documents/${documentId}/files/${fileId}/download`;
  };

  const handlePreview = async (documentId) => {
    const res = await apiFetch(`/api/archive/documents/${documentId}`);
    if (res.ok) {
      const data = await res.json();
      setPreviewDoc(data.document || data);
      setPreviewFiles(Array.isArray(data.files) ? data.files : []);
    } else {
      alert('تعذر تحميل معاينة المستند.');
    }
  };

  const canEditDocument = (doc) => canWrite && (doc.status === 'draft' || doc.status === 'rejected') && doc.created_by === (user?.id || user?.employee_id);

  const filtered = documents.filter((doc) => {
    if (filterCategory && doc.category_code !== filterCategory) return false;
    if (filterStatus && doc.status !== filterStatus) return false;
    if (filterDate && doc.created_at && !doc.created_at.startsWith(filterDate)) return false;
    return true;
  });

  const attachmentCountsByCategory = documents.reduce((counts, doc) => {
    counts[doc.category_code] = (counts[doc.category_code] || 0) + Number(doc.file_count || 0);
    return counts;
  }, {});

  const canUpload = canWrite && employeeId;
  const currentUserId = user?.id || user?.employee_id;
  const bulkSubmitCandidates = filtered.filter((doc) => (doc.status === 'draft' || doc.status === 'rejected') && (canManage || doc.created_by === currentUserId));
  const bulkReviewCandidates = filtered.filter((doc) => doc.status === 'pending-review');
  const bulkArchiveCandidates = filtered.filter((doc) => doc.status === 'approved');

  const closeUpload = () => {
    setUploadOpen(false);
    if (compactUpload) {
      setFiles([]);
      onClose?.();
    }
  };

  const uploadForm = (
    <form onSubmit={handleSubmitUpload} className={styles.formGrid}>
      {compactMode !== 'append' && (
        <>
          <FormField
            label="التصنيف *"
            type="select"
            value={form.category_code}
            onChange={(e) => setForm({ ...form, category_code: e.target.value })}
            required
            options={uploadCategories}
          />
          <FormField
            label="تاريخ رفع المستند"
            type="date"
            value={form.document_date}
            onChange={(e) => setForm({ ...form, document_date: e.target.value })}
            required={compactMode === 'edit'}
          />
        </>
      )}
      {compactMode !== 'edit' && (
        <div className={styles.formFull}>
          <label className={styles.label}>الملفات</label>
          <input
            type="file"
            multiple
            onChange={handleFileChange}
            className={styles.input}
            accept=".pdf,.jpg,.jpeg,.png,.docx"
          />
          <div className={styles.fileList}>
            {files.map((f, i) => (
              <div key={f.name + i} className={styles.fileChip}>
                {f.name}
                <button type="button" className={styles.fileRemove} onClick={() => removeFile(i)}>×</button>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className={styles.uploadActions}>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={closeUpload}>إلغاء</button>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={loading}>
          {loading
            ? 'جاري التنفيذ...'
            : compactMode === 'append'
              ? 'إضافة الملف'
              : compactMode === 'edit'
                ? 'حفظ التعديلات'
                : 'رفع المستند'}
        </button>
      </div>
    </form>
  );

  if (!open) return null;

  if (!activeEmployee) {
    if (compactUpload) return null;
    return (
      <div className={styles.panel}>
        <p className={styles.empty}>برجاء اختيار موظف من القائمة لعرض أرشفته.</p>
      </div>
    );
  }

  if (compactUpload) {
    if (!uploadOpen || !canUpload) return null;
    return (
      <div className={styles.previewOverlay} onClick={closeUpload}>
        <div
          className={`${styles.previewPanel} ${styles.compactUploadPanel}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={styles.previewHeader}>
            <h3>
              {compactMode === 'append'
                ? `إضافة ملف إلى مسودة ${compactDocumentLabel}`
                : compactMode === 'edit'
                  ? `تعديل بيانات مسودة ${compactDocumentLabel}`
                  : presetSourceModule === 'transfers'
                    ? 'رفع مستند الحالة الوظيفية'
                    : presetSourceModule === 'qualifications'
                      ? 'رفع مستند المؤهل العلمي'
                      : presetSourceModule === 'courses'
                        ? 'رفع مستند الدورة التدريبية'
                        : presetSourceModule === 'performance'
                          ? 'رفع مستند تقييم الأداء'
                          : presetSourceModule === 'rewards'
                            ? 'رفع مستند المكافأة'
                            : presetSourceModule === 'penalties'
                              ? 'رفع مستند الجزاء'
                              : presetSourceModule === 'financial-declarations'
                                ? 'رفع إقرار الذمة المالية'
                                : presetSourceModule === 'leaves'
                                  ? 'رفع مستند الإجازة'
                                  : 'رفع قرار عمل بنظام الـ 65%'}
            </h3>
            <button className={styles.previewClose} onClick={closeUpload} aria-label="إغلاق">×</button>
          </div>
          <div className={styles.previewBody}>
            {uploadForm}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>أرشفة مستندات الموظف</h2>
        {showCategorySummary && (
          <div className={styles.categorySummary} aria-label="ملخص مرفقات التصنيفات">
            {loading || error ? (
              <span className={styles.categorySummaryMessage} role={error ? 'alert' : undefined}>
                {error || 'جاري تحميل التصنيفات...'}
              </span>
            ) : uploadCategories.map((category) => {
                const fileCount = attachmentCountsByCategory[category.value] || 0;
                const hasFiles = fileCount > 0;
                return (
                  <span key={category.value} className={styles.categoryStatus}>
                    <span>{category.label}</span>
                    <span className={styles.categoryCount}>{fileCount.toLocaleString('ar-EG')}</span>
                    <span
                      className={hasFiles ? styles.categoryUploaded : styles.categoryMissing}
                      aria-label={hasFiles ? 'تم رفع مرفق' : 'لا توجد ملفات'}
                      title={hasFiles ? 'تم رفع مرفق' : 'لا توجد ملفات'}
                    >
                      {hasFiles ? '✓' : '✗'}
                    </span>
                  </span>
                );
              })}
          </div>
        )}
        {onClose && (
          <button className={styles.previewClose} onClick={onClose} aria-label="إغلاق">×</button>
        )}
        {canUpload && (
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => {
              setForm((current) => ({ ...current, document_date: getTodayDate() }));
              setUploadOpen(true);
            }}
          >
            + إضافة مستند
          </button>
        )}
        {isArchivePage && canManage && (
          <div className={styles.bulkActions}>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => runBulkAction('submit', bulkSubmitCandidates)} disabled={bulkLoading || bulkSubmitCandidates.length === 0}>
              إرسال الكل للمراجعة ({bulkSubmitCandidates.length})
            </button>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => runBulkAction('review', bulkReviewCandidates)} disabled={bulkLoading || bulkReviewCandidates.length === 0}>
              اعتماد الكل ({bulkReviewCandidates.length})
            </button>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => runBulkAction('archive', bulkArchiveCandidates)} disabled={bulkLoading || bulkArchiveCandidates.length === 0}>
              أرشفة الكل ({bulkArchiveCandidates.length})
            </button>
          </div>
        )}
      </div>

      {uploadOpen && (
        <Card title="رفع مستند جديد" className={styles.uploadCard}>
          {uploadForm}
        </Card>
      )}

      {isArchivePage && (
        <Card className={styles.listCard}>
          <div className={styles.listHeader}>
            <h3>قائمة المستندات</h3>
            <div className={styles.filters}>
              <FormField
                label="التصنيف"
                type="select"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                options={CATEGORIES}
              />
              <FormField
                label="الحالة"
                type="select"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                options={STATUS_OPTIONS}
              />
              <FormField
                label="التاريخ"
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
              />
            </div>
          </div>
          <div className={styles.tableWrap}>
            {loading ? (
              <div className={styles.loading}>جاري التحميل...</div>
            ) : filtered.length > 0 ? (
              <table>
                <thead>
                  <tr>
                    <th>رقم الأرشفة</th>
                    <th>كود التصنيف</th>
                    <th>العنوان / التصنيف</th>
                    <th>تاريخ المستند</th>
                    <th>الحالة</th>
                    <th>المرفع</th>
                    <th>المراجع</th>
                    <th>تاريخ الإنشاء</th>
                    <th>الملفات</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((doc) => (
                    <tr key={doc.document_id}>
                      <td>{doc.archive_number || getLinkedArchiveNumber(
                        doc.source_module,
                        doc.category_code,
                        doc.source_record_id
                      ) || '---'}</td>
                      <td>{CATEGORY_ABBR[doc.category_code] || doc.category_code || '---'}</td>
                      <td>
                        <div>{doc.title || '---'}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{doc.category_code || '---'}</div>
                      </td>
                      <td>{formatDateDisplay(doc.document_date)}</td>
                      <td>
                        <span className={styles.statusBadge} style={{ backgroundColor: STATUS_COLORS[doc.status] || '#6b7280' }}>
                          {STATUS_LABELS[doc.status] || doc.status}
                        </span>
                      </td>
                      <td>{doc.created_by_name || doc.created_by || '---'}</td>
                      <td>{doc.reviewed_by_name || doc.reviewed_by || '---'}</td>
                      <td>{formatDateDisplay(doc.created_at)}</td>
                      <td>{doc.file_count || 0}</td>
                      <td className={styles.actionsCell}>
                        <button className={styles.iconBtn} onClick={() => handlePreview(doc.document_id)} title="معاينة">👁</button>
                        <button className={styles.iconBtn} onClick={() => printArchiveDocument(doc.document_id)} title="طباعة">🖨</button>
                        {canWrite && doc.status === 'draft' && (
                          <button className={styles.iconBtn} onClick={() => setForm({ ...form, category_code: doc.category_code, title: doc.title, document_date: doc.document_date, issuing_authority: doc.issuing_authority, archive_number: doc.archive_number || '', notes: doc.notes || '' }, setUploadOpen(true))} title="تعديل">✏</button>
                        )}
                        {canWrite && (doc.status === 'draft' || doc.status === 'rejected') && (
                          <button className={styles.iconBtn} onClick={() => handleSubmitDocument(doc.document_id)} title="إرسال للمراجعة">📤</button>
                        )}
                        {canManage && doc.status === 'pending-review' && (
                          <>
                            <button className={styles.iconBtn} onClick={() => handleReview(doc.document_id, 'approve')} title="اعتماد">✅</button>
                            <button className={styles.iconBtn} onClick={() => handleReview(doc.document_id, 'reject')} title="رفض">❌</button>
                          </>
                        )}
                        {canManage && doc.status === 'approved' && (
                          <button className={styles.iconBtn} onClick={() => handleArchive(doc.document_id)} title="أرشفة">🗄</button>
                        )}
                        {canManage && !['deleted'].includes(doc.status) && (
                          <button className={`${styles.iconBtn} ${styles.dangerBtn}`} onClick={() => handleSoftDelete(doc.document_id)} title="حذف">🗑</button>
                        )}
                        {canManage && doc.status === 'deleted' && (
                          <button className={styles.iconBtn} onClick={() => handleRestore(doc.document_id)} title="استعادة">♻</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className={styles.empty}>لا توجد مستندات مسجلة لهذا الموظف.</div>
            )}
          </div>
        </Card>
      )}

      {previewDoc && (
        <div className={styles.previewOverlay} onClick={() => setPreviewDoc(null)}>
          <div className={styles.previewPanel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.previewHeader}>
              <h3>معاينة المستند</h3>
              <button className={styles.previewClose} onClick={() => setPreviewDoc(null)}>×</button>
            </div>
            <div className={styles.previewBody}>
              <div>
                <strong>العنوان:</strong> {previewDoc.title || '---'}
              </div>
              <div>
                <strong>التصنيف:</strong> {previewDoc.category_code || '---'}
              </div>
              <div>
                <strong>الحالة:</strong> {STATUS_LABELS[previewDoc.status] || previewDoc.status}
              </div>
              <div>
                <strong>تاريخ الإنشاء:</strong> {formatDateDisplay(previewDoc.created_at)}
              </div>
              {previewFiles.length > 0 && (
                <>
                  <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>الملفات:</h4>
                  {previewFiles.map((f) => (
                    <div key={f.file_id} className={styles.filePreview}>
                      {f.mime_type && f.mime_type.startsWith('image/') ? (
                        <img src={`${API_BASE}/api/archive/documents/${previewDoc.document_id}/files/${f.file_id}`} alt={f.original_filename} />
                      ) : (
                        <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)' }}>{f.original_filename}</div>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
