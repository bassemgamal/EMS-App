"use client";
import { useState, useEffect, useCallback, useRef } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import { printArchiveDocument } from '@/utils/printArchiveDocument';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import Button from '@/components/Button';
import ArchivePanel from '@/components/ArchivePanel';
import styles from './page.module.css';

const API = 'http://localhost:5001';

const ARCHIVE_STATUS_LABELS = {
    draft: 'مسودة',
    'pending-review': 'قيد المراجعة',
    rejected: 'مرفوضة',
    approved: 'معتمدة',
    archived: 'مؤرشفة',
    deleted: 'محذوفة'
};

const ARCHIVE_STATUS_COLORS = {
    draft: '#92400e',
    'pending-review': '#1d4ed8',
    rejected: '#b91c1c',
    approved: '#166534',
    archived: '#3730a3',
    deleted: '#475569'
};

const dateValueForInput = (value) => (value ? String(value).slice(0, 10) : '');

export default function QualificationsCoursesPage() {
    const { activeEmployee } = useEmployee();
    const { user, hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageArchive = hasRole(['MANAGER', 'ADMIN']);
    const showActions = canEdit || canDelete || canArchive;

    const [qualRecords, setQualRecords] = useState([]);
    const [qualLoading, setQualLoading] = useState(false);
    const [qualSaving, setQualSaving] = useState(false);
    const [qualNewData, setQualNewData] = useState({
        qualification_type: '', qualification_specialization: '',
        qualification_year: '', qualification_issuer: '', qualification_level: ''
    });

    const [courseRecords, setCourseRecords] = useState([]);
    const [courseLoading, setCourseLoading] = useState(false);
    const [courseSaving, setCourseSaving] = useState(false);
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [archiveModal, setArchiveModal] = useState(null);
    const [deletingRecordKey, setDeletingRecordKey] = useState(null);
    const [editingRecord, setEditingRecord] = useState(null);
    const [editSaving, setEditSaving] = useState(false);
    const editFormAnchorRef = useRef(null);
    const [courseNewData, setCourseNewData] = useState({
        course_name: '', course_date: '', course_duration: '', course_organization: '', course_result: ''
    });

    const [optionsLoading, setOptionsLoading] = useState(false);
    const [referenceOptions, setReferenceOptions] = useState({
        qualification_type: [],
        qualification_specialization: [],
        qualification_issuer: [],
        qualification_level: [],
        course_name: [],
        course_organization: [],
        course_result: []
    });

    const fetchQualRecords = async () => {
        if (!activeEmployee) return;
        setQualLoading(true);
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/qualifications`);
            const data = await res.json();
            setQualRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch qualifications failed:', error); }
        finally { setQualLoading(false); }
    };

    const fetchCourseRecords = async () => {
        if (!activeEmployee) return;
        setCourseLoading(true);
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/courses`);
            const data = await res.json();
            setCourseRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch courses failed:', error); }
        finally { setCourseLoading(false); }
    };

    const loadArchiveDocuments = useCallback(async () => {
        const employeeId = activeEmployee?.employee_id;
        if (!employeeId || !canArchive) {
            setArchiveDocuments([]);
            setArchiveStatusLoading(false);
            setArchiveStatusError(null);
            return;
        }

        setArchiveStatusLoading(true);
        setArchiveStatusError(null);
        try {
            const responses = await Promise.all(['qualification', 'course'].map((categoryCode) => (
                apiFetch(`${API}/api/archive/${employeeId}/documents?category_code=${categoryCode}`)
            )));
            const documents = [];
            for (const response of responses) {
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.message || 'فشل تحميل مستندات الأرشيف');
                }
                const data = await response.json();
                if (!Array.isArray(data) && !Array.isArray(data?.documents)) {
                    throw new Error('استجابة مستندات الأرشيف غير صالحة');
                }
                documents.push(...(Array.isArray(data) ? data : data.documents));
            }
            setArchiveDocuments(documents.filter((document) => (
                ['qualifications', 'courses'].includes(document.source_module)
            )));
        } catch (error) {
            console.error('Failed to load qualification and course archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    useEffect(() => {
        fetchQualRecords();
        fetchCourseRecords();
    }, [activeEmployee]);

    useEffect(() => {
        loadArchiveDocuments();
    }, [loadArchiveDocuments]);

    useEffect(() => {
        if (editingRecord) {
            editFormAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editingRecord]);

    useEffect(() => {
        const categories = [
            'qualification_type', 'qualification_specialization', 'qualification_issuer', 'qualification_level',
            'course_name', 'course_organization', 'course_result'
        ];
        setOptionsLoading(true);
        Promise.all(categories.map(async category => {
            const response = await apiFetch(`${API}/api/reference-data/values?category=${category}`);
            if (!response.ok) throw new Error(`تعذر تحميل بيانات ${category}`);
            const values = await response.json();
            return [category, Array.isArray(values) ? values : []];
        }))
            .then(values => setReferenceOptions(Object.fromEntries(values)))
            .catch(error => {
                console.error('Failed to load reference options:', error);
                alert('تعذر تحميل القيم المرجعية');
            })
            .finally(() => setOptionsLoading(false));
    }, []);

    const getArchiveDocument = (sourceModule, recordId, categoryCode) => archiveDocuments.find((document) => (
        document.source_module === sourceModule
        && String(document.source_record_id) === String(recordId)
        && document.category_code === categoryCode
    ));

    const canModifyArchiveDocument = (document) => (
        ['draft', 'pending-review', 'rejected'].includes(document.status)
        && (canManageArchive || String(document.created_by) === String(user?.id ?? user?.employee_id))
    );

    const handleEditRecord = (type, record) => {
        setEditingRecord(type === 'qualification'
            ? {
                type,
                id: record.qualification_id,
                data: {
                    qualification_type: record.qualification_type || '',
                    qualification_specialization: record.qualification_specialization || '',
                    qualification_year: record.qualification_year ?? '',
                    qualification_issuer: record.qualification_issuer || '',
                    qualification_level: record.qualification_level || ''
                }
            }
            : {
                type,
                id: record.course_id,
                data: {
                    course_name: record.course_name || '',
                    course_date: dateValueForInput(record.course_date),
                    course_duration: record.course_duration || '',
                    course_organization: record.course_organization || '',
                    course_result: record.course_result || ''
                }
            });
    };

    const handleSaveEditedRecord = async (e) => {
        e.preventDefault();
        if (!canEdit || !editingRecord) return;
        const isQualification = editingRecord.type === 'qualification';
        const endpoint = isQualification ? 'qualifications' : 'courses';
        setEditSaving(true);
        try {
            const response = await apiFetch(
                `${API}/api/details/${activeEmployee.employee_id}/${endpoint}/${editingRecord.id}`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(editingRecord.data)
                }
            );
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || `فشل تعديل سجل ${isQualification ? 'المؤهل' : 'الدورة'}`);
                return;
            }
            setEditingRecord(null);
            alert(`تم تعديل سجل ${isQualification ? 'المؤهل' : 'الدورة'} بنجاح`);
            await Promise.all([
                isQualification ? fetchQualRecords() : fetchCourseRecords(),
                loadArchiveDocuments()
            ]);
        } catch (error) {
            console.error(`Update ${endpoint} failed:`, error);
            alert(`فشل تعديل السجل: ${error.message}`);
        } finally {
            setEditSaving(false);
        }
    };

    const handleAddQual = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        setQualSaving(true);
        try {
            await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/qualifications`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(qualNewData)
            });
            setQualNewData({ qualification_type: '', qualification_specialization: '', qualification_year: '', qualification_issuer: '', qualification_level: '' });
            fetchQualRecords();
        } catch (error) { console.error('Save qualification failed:', error); }
        finally { setQualSaving(false); }
    };

    const handleDeleteQual = async (id) => {
        if (!canDelete) return;
        if (!confirm('سيتم حذف سجل المؤهل وملفات أرشيفه المرتبطة نهائيًا. هل تريد المتابعة؟')) return;
        setDeletingRecordKey(`qualification-${id}`);
        try {
            const response = await apiFetch(`${API}/api/details/qualifications/${id}`, { method: 'DELETE' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف سجل المؤهل');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف السجل والأرشيف، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف سجل المؤهل وملفات الأرشيف المرتبطة به.');
            await Promise.all([fetchQualRecords(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Delete qualification failed:', error);
            alert(`فشل حذف سجل المؤهل: ${error.message}`);
        } finally {
            setDeletingRecordKey(null);
        }
    };

    const handleAddCourse = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        setCourseSaving(true);
        try {
            await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/courses`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(courseNewData)
            });
            setCourseNewData({ course_name: '', course_date: '', course_duration: '', course_organization: '', course_result: '' });
            fetchCourseRecords();
        } catch (error) { console.error('Save course failed:', error); }
        finally { setCourseSaving(false); }
    };

    const handleDeleteCourse = async (id) => {
        if (!canDelete) return;
        if (!confirm('سيتم حذف سجل الدورة وملفات أرشيفها المرتبطة نهائيًا. هل تريد المتابعة؟')) return;
        setDeletingRecordKey(`course-${id}`);
        try {
            const response = await apiFetch(`${API}/api/details/courses/${id}`, { method: 'DELETE' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف سجل الدورة');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف السجل والأرشيف، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف سجل الدورة وملفات الأرشيف المرتبطة بها.');
            await Promise.all([fetchCourseRecords(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Delete course failed:', error);
            alert(`فشل حذف سجل الدورة: ${error.message}`);
        } finally {
            setDeletingRecordKey(null);
        }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />
            <div className={styles.layout}>
<Card title="إضافة مؤهل" actions={
    canEdit ? (
        <Button type="submit" variant="primary" size="md" disabled={qualSaving} form="qual-form">
            {qualSaving ? 'جاري الإضافة...' : 'إضافة'}
        </Button>
    ) : (
        <p className={styles.readonlyNote}>وضع العرض فقط</p>
    )
}>
    <form id="qual-form" onSubmit={handleAddQual} className={styles.grid}>
                        <FormField disabled={!canEdit || optionsLoading} label="النوع" type="select" options={referenceOptions.qualification_type.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_type} onChange={(e) => setQualNewData({ ...qualNewData, qualification_type: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="التخصص" type="autocomplete" listId="qualification-specializations" options={referenceOptions.qualification_specialization.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_specialization} onChange={(e) => setQualNewData({ ...qualNewData, qualification_specialization: e.target.value })} />
                        <FormField disabled={!canEdit} label="السنة" type="number" value={qualNewData.qualification_year} onChange={(e) => setQualNewData({ ...qualNewData, qualification_year: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="جهة الصدور" type="autocomplete" listId="qualification-issuers" options={referenceOptions.qualification_issuer.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_issuer} onChange={(e) => setQualNewData({ ...qualNewData, qualification_issuer: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="المستوى" type="select" options={referenceOptions.qualification_level.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_level} onChange={(e) => setQualNewData({ ...qualNewData, qualification_level: e.target.value })} />
                </form>
            </Card>
            <Card title="إضافة دورة تدريبية" actions={
    canEdit ? (
        <Button type="submit" variant="primary" size="md" disabled={courseSaving} form="course-form">
            {courseSaving ? 'جاري الإضافة...' : 'إضافة دورة'}
        </Button>
    ) : (
        <p className={styles.readonlyNote}>وضع العرض فقط</p>
    )
}>
    <form id="course-form" onSubmit={handleAddCourse} className={styles.grid}>
                        <FormField disabled={!canEdit || optionsLoading} label="اسم الدورة" type="autocomplete" listId="course-names" options={referenceOptions.course_name.map(option => ({ label: option.label || option.value, value: option.value }))} value={courseNewData.course_name} onChange={(e) => setCourseNewData({ ...courseNewData, course_name: e.target.value })} />
                        <FormField disabled={!canEdit} label="التاريخ" type="date" value={courseNewData.course_date} onChange={(e) => setCourseNewData({ ...courseNewData, course_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="المدة" value={courseNewData.course_duration} onChange={(e) => setCourseNewData({ ...courseNewData, course_duration: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="الجهة المنظمة" type="autocomplete" listId="course-organizations" options={referenceOptions.course_organization.map(option => ({ label: option.label || option.value, value: option.value }))} value={courseNewData.course_organization} onChange={(e) => setCourseNewData({ ...courseNewData, course_organization: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="النتيجة" type="autocomplete" listId="course-results" options={referenceOptions.course_result.map(option => ({ label: option.label || option.value, value: option.value }))} value={courseNewData.course_result} onChange={(e) => setCourseNewData({ ...courseNewData, course_result: e.target.value })} />
                </form>
            </Card>
                {editingRecord?.type === 'qualification' && (
                    <div ref={editFormAnchorRef}>
                        <Card title={`تعديل سجل المؤهل رقم ${editingRecord.id}`}>
                            <form onSubmit={handleSaveEditedRecord} className={styles.grid}>
                                <FormField disabled={editSaving || optionsLoading} label="النوع" type="select" options={referenceOptions.qualification_type.map(option => ({ label: option.label || option.value, value: option.value }))} value={editingRecord.data.qualification_type} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, qualification_type: e.target.value } })} />
                                <FormField disabled={editSaving || optionsLoading} label="التخصص" type="autocomplete" listId="edit-qualification-specializations" options={referenceOptions.qualification_specialization.map(option => ({ label: option.label || option.value, value: option.value }))} value={editingRecord.data.qualification_specialization} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, qualification_specialization: e.target.value } })} />
                                <FormField disabled={editSaving} label="السنة" type="number" value={editingRecord.data.qualification_year} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, qualification_year: e.target.value } })} />
                                <FormField disabled={editSaving || optionsLoading} label="جهة الصدور" type="autocomplete" listId="edit-qualification-issuers" options={referenceOptions.qualification_issuer.map(option => ({ label: option.label || option.value, value: option.value }))} value={editingRecord.data.qualification_issuer} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, qualification_issuer: e.target.value } })} />
                                <FormField disabled={editSaving || optionsLoading} label="المستوى" type="select" options={referenceOptions.qualification_level.map(option => ({ label: option.label || option.value, value: option.value }))} value={editingRecord.data.qualification_level} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, qualification_level: e.target.value } })} />
                                <div className={styles.formActions}>
                                    <Button type="submit" variant="primary" size="md" disabled={editSaving}>
                                        {editSaving ? 'جاري الحفظ...' : 'حفظ التعديل'}
                                    </Button>
                                    <Button type="button" variant="secondary" size="md" disabled={editSaving} onClick={() => setEditingRecord(null)}>
                                        إلغاء
                                    </Button>
                                </div>
                            </form>
                        </Card>
                    </div>
                )}
                <Card title="قائمة المؤهلات">
                    {qualLoading ? <p>جاري التحميل...</p> : (
                        <div className={styles.tableWrapper}>
                        <table className={`${styles.table} ${styles.qualificationTable} ${
                            canArchive && showActions
                                ? styles.qualificationFull
                                : canArchive
                                    ? styles.qualificationArchiveOnly
                                    : showActions
                                        ? styles.qualificationActionsOnly
                                        : styles.qualificationBasic
                        }`}>
                            <thead>
                                <tr>
                                    <th>معرّف السجل</th>
                                    <th>النوع</th>
                                    <th>التخصص</th>
                                    <th>السنة</th>
                                    <th>المستوى</th>
                                    {canArchive && <th>حالة الأرشفة</th>}
                                    {showActions && <th>الإجراءات</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {qualRecords.length > 0 ? qualRecords.map((reg) => {
                                    const archiveDocument = canArchive
                                        ? getArchiveDocument('qualifications', reg.qualification_id, 'qualification')
                                        : null;
                                    const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);

                                    return (
                                        <tr key={reg.qualification_id}>
                                            <td>{reg.qualification_id}</td>
                                            <td>{reg.qualification_type}</td>
                                            <td>{reg.qualification_specialization}</td>
                                            <td>{reg.qualification_year}</td>
                                            <td>{reg.qualification_level}</td>
                                            {canArchive && (
                                                <td>
                                                    {archiveStatusLoading ? (
                                                        'جاري التحميل...'
                                                    ) : archiveStatusError ? (
                                                        <span style={{ color: 'var(--danger)' }}>{archiveStatusError}</span>
                                                    ) : archiveDocument ? (
                                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                                            <span style={{ color: ARCHIVE_STATUS_COLORS[archiveDocument.status] || '#64748b', background: '#f1f5f9', borderRadius: '999px', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                                {ARCHIVE_STATUS_LABELS[archiveDocument.status] || archiveDocument.status}
                                                            </span>
                                                            <small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                                رقم الأرشيف: {archiveDocument.archive_number || `QUAL-${reg.qualification_id}`}
                                                            </small>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: 'var(--text-muted)' }}>لا يوجد مؤهل مرفوع</span>
                                                    )}
                                                </td>
                                            )}
                                            {showActions && (
                                                <td>
                                                    <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                        {canEdit && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => handleEditRecord('qualification', reg)}
                                                                disabled={editSaving}
                                                            >
                                                                تعديل
                                                            </Button>
                                                        )}
                                                        {canDelete && (
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                size="sm"
                                                                onClick={() => handleDeleteQual(reg.qualification_id)}
                                                                disabled={deletingRecordKey === `qualification-${reg.qualification_id}`}
                                                            >
                                                                {deletingRecordKey === `qualification-${reg.qualification_id}` ? 'جاري الحذف...' : 'حذف'}
                                                            </Button>
                                                        )}
                                                        {canArchive && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ sourceModule: 'qualifications', sourceRecordId: reg.qualification_id, categoryCode: 'qualification', record: reg, mode: 'create' })}
                                                            >
                                                                أرشفة المؤهل
                                                            </Button>
                                                        )}
                                                        {canArchive && canModifyDocument && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    variant="primary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ sourceModule: 'qualifications', sourceRecordId: reg.qualification_id, categoryCode: 'qualification', record: reg, document: archiveDocument, mode: 'append' })}
                                                                >
                                                                    رفع ملف آخر
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ sourceModule: 'qualifications', sourceRecordId: reg.qualification_id, categoryCode: 'qualification', record: reg, document: archiveDocument, mode: 'edit' })}
                                                                >
                                                                    تعديل المسودة
                                                                </Button>
                                                            </>
                                                        )}
                                                        {canArchive && archiveDocument && archiveDocument.status !== 'deleted' && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => printArchiveDocument(archiveDocument.document_id)}
                                                            >
                                                                طباعة
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                }) : (
                                    <tr><td colSpan={5 + Number(canArchive) + Number(showActions)} className={styles.noData}>لا يوجد سجلات مؤهلات</td></tr>
                                )}
                            </tbody>
                        </table>
                        </div>
                    )}
                </Card>
                {editingRecord?.type === 'course' && (
                    <div ref={editFormAnchorRef}>
                        <Card title={`تعديل سجل الدورة رقم ${editingRecord.id}`}>
                            <form onSubmit={handleSaveEditedRecord} className={styles.grid}>
                                <FormField disabled={editSaving || optionsLoading} label="اسم الدورة" type="autocomplete" listId="edit-course-names" options={referenceOptions.course_name.map(option => ({ label: option.label || option.value, value: option.value }))} value={editingRecord.data.course_name} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, course_name: e.target.value } })} />
                                <FormField disabled={editSaving} label="التاريخ" type="date" value={editingRecord.data.course_date} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, course_date: e.target.value } })} />
                                <FormField disabled={editSaving} label="المدة" value={editingRecord.data.course_duration} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, course_duration: e.target.value } })} />
                                <FormField disabled={editSaving || optionsLoading} label="الجهة المنظمة" type="autocomplete" listId="edit-course-organizations" options={referenceOptions.course_organization.map(option => ({ label: option.label || option.value, value: option.value }))} value={editingRecord.data.course_organization} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, course_organization: e.target.value } })} />
                                <FormField disabled={editSaving || optionsLoading} label="النتيجة" type="autocomplete" listId="edit-course-results" options={referenceOptions.course_result.map(option => ({ label: option.label || option.value, value: option.value }))} value={editingRecord.data.course_result} onChange={(e) => setEditingRecord({ ...editingRecord, data: { ...editingRecord.data, course_result: e.target.value } })} />
                                <div className={styles.formActions}>
                    <Button type="submit" variant="primary" size="md" disabled={editSaving}>
                        {editSaving ? 'جاري الحفظ...' : 'حفظ التعديل'}
                    </Button>
                    <Button type="button" variant="secondary" size="md" disabled={editSaving} onClick={() => setEditingRecord(null)}>
                        إلغاء
                    </Button>
                                </div>
                            </form>
                        </Card>
                    </div>
                )}
                <Card title="سجل الدورات">
                    {courseLoading ? <p>جاري التحميل...</p> : (
                        <div className={styles.tableWrapper}>
                        <table className={`${styles.table} ${styles.courseTable} ${
                            canArchive && showActions
                                ? styles.courseFull
                                : canArchive
                                    ? styles.courseArchiveOnly
                                    : showActions
                                        ? styles.courseActionsOnly
                                        : styles.courseBasic
                        }`}>
                            <thead>
                                <tr>
                                    <th>معرّف السجل</th>
                                    <th>الاسم</th>
                                    <th>التاريخ</th>
                                    <th>المدة</th>
                                    <th>النتيجة</th>
                                    {canArchive && <th>حالة الأرشفة</th>}
                                    {showActions && <th>الإجراءات</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {courseRecords.length > 0 ? courseRecords.map((reg) => {
                                    const archiveDocument = canArchive
                                        ? getArchiveDocument('courses', reg.course_id, 'course')
                                        : null;
                                    const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);

                                    return (
                                        <tr key={reg.course_id}>
                                            <td>{reg.course_id}</td>
                                            <td>{reg.course_name}</td>
                                            <td>{new Date(reg.course_date).toLocaleDateString()}</td>
                                            <td>{reg.course_duration}</td>
                                            <td>{reg.course_result}</td>
                                            {canArchive && (
                                                <td>
                                                    {archiveStatusLoading ? (
                                                        'جاري التحميل...'
                                                    ) : archiveStatusError ? (
                                                        <span style={{ color: 'var(--danger)' }}>{archiveStatusError}</span>
                                                    ) : archiveDocument ? (
                                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                                            <span style={{ color: ARCHIVE_STATUS_COLORS[archiveDocument.status] || '#64748b', background: '#f1f5f9', borderRadius: '999px', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                                {ARCHIVE_STATUS_LABELS[archiveDocument.status] || archiveDocument.status}
                                                            </span>
                                                            <small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                                رقم الأرشيف: {archiveDocument.archive_number || `COURSE-${reg.course_id}`}
                                                            </small>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: 'var(--text-muted)' }}>لا يوجد دورة مرفوعة</span>
                                                    )}
                                                </td>
                                            )}
                                            {showActions && (
                                                <td>
                                                    <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                        {canEdit && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => handleEditRecord('course', reg)}
                                                                disabled={editSaving}
                                                            >
                                                                تعديل
                                                            </Button>
                                                        )}
                                                        {canDelete && (
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                size="sm"
                                                                onClick={() => handleDeleteCourse(reg.course_id)}
                                                                disabled={deletingRecordKey === `course-${reg.course_id}`}
                                                            >
                                                                {deletingRecordKey === `course-${reg.course_id}` ? 'جاري الحذف...' : 'حذف'}
                                                            </Button>
                                                        )}
                                                        {canArchive && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ sourceModule: 'courses', sourceRecordId: reg.course_id, categoryCode: 'course', record: reg, mode: 'create' })}
                                                            >
                                                                أرشفة الدورة
                                                            </Button>
                                                        )}
                                                        {canArchive && canModifyDocument && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    variant="primary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ sourceModule: 'courses', sourceRecordId: reg.course_id, categoryCode: 'course', record: reg, document: archiveDocument, mode: 'append' })}
                                                                >
                                                                    رفع ملف آخر
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ sourceModule: 'courses', sourceRecordId: reg.course_id, categoryCode: 'course', record: reg, document: archiveDocument, mode: 'edit' })}
                                                                >
                                                                    تعديل المسودة
                                                                </Button>
                                                            </>
                                                        )}
                                                        {canArchive && archiveDocument && archiveDocument.status !== 'deleted' && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => printArchiveDocument(archiveDocument.document_id)}
                                                            >
                                                                طباعة
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                }) : (
                                    <tr><td colSpan={5 + Number(canArchive) + Number(showActions)} className={styles.noData}>لا يوجد سجلات</td></tr>
                                )}
                            </tbody>
                        </table>
                        </div>
                    )}
                </Card>
            </div>

            {archiveModal && (
                <ArchivePanel
                    key={`${archiveModal.sourceModule}-${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.sourceRecordId}`}
                    open
                    compactUpload
                    compactMode={archiveModal.mode}
                    existingDocument={archiveModal.document}
                    sourceModule={archiveModal.sourceModule}
                    categoryCode={archiveModal.categoryCode}
                    sourceRecordId={archiveModal.sourceRecordId}
                    loadOnMount={false}
                    onUploaded={loadArchiveDocuments}
                    onClose={() => setArchiveModal(null)}
                />
            )}
        </div>
    );
}
