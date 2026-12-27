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

const evaluationYears = Array.from({ length: 201 }, (_, index) => String(2100 - index));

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

export default function PerformancePage() {
    const { activeEmployee } = useEmployee();
    const { user, hasRole } = useAuth();
    const currentYear = String(new Date().getFullYear());
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageArchive = hasRole(['MANAGER', 'ADMIN']);
    const showActions = canEdit || canDelete || canArchive;
    const [records, setRecords] = useState([]);
    const [penaltySummary, setPenaltySummary] = useState([]);
    const [evaluators, setEvaluators] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [archiveModal, setArchiveModal] = useState(null);
    const [deletingPerformanceId, setDeletingPerformanceId] = useState(null);
    const [editingPerformance, setEditingPerformance] = useState(null);
    const [editSaving, setEditSaving] = useState(false);
    const editFormAnchorRef = useRef(null);
    const [showYearlyDetails, setShowYearlyDetails] = useState(false);
    const [newData, setNewData] = useState({
        evaluation_year: currentYear,
        evaluation_half: '',
        score: '',
        notes: '',
        evaluator: ''
    });

    const getRating = (score) => {
        if (score === null || score === undefined || isNaN(score)) return "---";
        if (score >= 90) return "ممتاز";
        if (score >= 80) return "كفئ";
        if (score >= 65) return "فوق متوسط";
        if (score >= 50) return "متوسط";
        return "ضعيف";
    };

    const penaltyYear = Number(newData.evaluation_year) || new Date().getFullYear();
    const filteredPenalties = penaltySummary.filter((record) => {
        const penaltyDate = new Date(record.penalty_date);
        if (Number.isNaN(penaltyDate.getTime()) || penaltyDate.getFullYear() !== penaltyYear) return false;
        const month = penaltyDate.getMonth() + 1;
        if (newData.evaluation_half === 'النصف الأول') return month <= 6;
        if (newData.evaluation_half === 'النصف الثاني') return month >= 7;
        return true;
    });

    const yearlyTotals = records.reduce((totals, record) => {
        const year = Number(record.evaluation_year);
        const score = Number(record.score);
        if (!Number.isFinite(year) || !Number.isFinite(score)) return totals;

        if (!totals[year]) totals[year] = { total: 0, count: 0 };
        totals[year].total += score;
        totals[year].count += 1;
        return totals;
    }, {});

    const totalYearlyScores = Object.values(yearlyTotals).reduce(
        (totals, yearlyTotal) => ({
            total: totals.total + yearlyTotal.total,
            count: totals.count + yearlyTotal.count
        }),
        { total: 0, count: 0 }
    );
    const overallAverage = totalYearlyScores.count > 0
        ? totalYearlyScores.total / totalYearlyScores.count
        : null;

    const yearlyAverages = Object.entries(yearlyTotals)
        .map(([year, { total, count }]) => {
            const average = total / count;
            return { year, average: average.toFixed(1), rating: getRating(average) };
        })
        .sort((a, b) => Number(b.year) - Number(a.year));

    const fetchRecords = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/performance`);
            const data = await res.json();
            setRecords(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Fetch failed:', error);
        } finally {
            setLoading(false);
        }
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
            const response = await apiFetch(
                `http://localhost:5001/api/archive/${employeeId}/documents?category_code=performance`
            );
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'فشل تحميل مستندات الأرشيف');
            }
            const data = await response.json();
            if (!Array.isArray(data) && !Array.isArray(data?.documents)) {
                throw new Error('استجابة مستندات الأرشيف غير صالحة');
            }
            const documents = Array.isArray(data) ? data : data.documents;
            setArchiveDocuments(documents.filter((document) => document.source_module === 'performance'));
        } catch (error) {
            console.error('Failed to load performance archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    const fetchPenaltySummary = async () => {
        if (!activeEmployee) return;
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/penalties`);
            const data = await res.json();
            setPenaltySummary(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Fetch penalty summary failed:', error);
        }
    };

    const fetchEvaluators = async () => {
        try {
            const res = await apiFetch('http://localhost:5001/api/reference-data/values?category=evaluation_approver');
            const data = await res.json();
            setEvaluators(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Fetch evaluators failed:', error);
        }
    };

    useEffect(() => {
        fetchRecords();
        fetchPenaltySummary();
        fetchEvaluators();
    }, [activeEmployee]);

    useEffect(() => {
        loadArchiveDocuments();
    }, [loadArchiveDocuments]);

    useEffect(() => {
        if (editingPerformance) {
            editFormAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editingPerformance]);

    const getArchiveDocument = (recordId) => archiveDocuments.find((document) => (
        document.source_module === 'performance'
        && String(document.source_record_id) === String(recordId)
        && document.category_code === 'performance'
    ));

    const canModifyArchiveDocument = (document) => (
        ['draft', 'pending-review', 'rejected'].includes(document.status)
        && (canManageArchive || String(document.created_by) === String(user?.id ?? user?.employee_id))
    );

    const handleEdit = (record) => {
        setEditingPerformance({
            id: record.performance_id,
            data: {
                evaluation_year: String(record.evaluation_year ?? currentYear),
                evaluation_half: record.evaluation_half || '',
                score: String(record.score ?? ''),
                notes: record.notes || '',
                evaluator: record.evaluator || ''
            }
        });
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!canEdit || !editingPerformance) return;
        setEditSaving(true);
        try {
            const response = await apiFetch(
                `http://localhost:5001/api/details/${activeEmployee.employee_id}/performance/${editingPerformance.id}`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(editingPerformance.data)
                }
            );
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل تعديل سجل الأداء');
                return;
            }
            setEditingPerformance(null);
            alert('تم تعديل سجل الأداء بنجاح');
            await Promise.all([fetchRecords(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Update performance failed:', error);
            alert(`فشل تعديل سجل الأداء: ${error.message}`);
        } finally {
            setEditSaving(false);
        }
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        setSaving(true);
        try {
            const response = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/performance`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...newData,
                    notes: newData.notes.trim() || null
                })
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'فشل حفظ التقييم');
            }
            setNewData({ evaluation_year: currentYear, evaluation_half: '', score: '', notes: '', evaluator: '' });
            fetchRecords();
        } catch (error) {
            console.error('Save failed:', error);
            alert(error.message || 'فشل حفظ التقييم');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!canDelete) return;
        if (!confirm('سيتم حذف سجل الأداء وملفات أرشيفه المرتبطة نهائيًا. هل تريد المتابعة؟')) return;
        setDeletingPerformanceId(id);
        try {
            const response = await apiFetch(`http://localhost:5001/api/details/performance/${id}`, { method: 'DELETE' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف سجل الأداء');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف السجل والأرشيف، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف سجل الأداء وملفات الأرشيف المرتبطة به.');
            await Promise.all([fetchRecords(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Delete failed:', error);
            alert(`فشل حذف سجل الأداء: ${error.message}`);
        } finally {
            setDeletingPerformanceId(null);
        }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />

            <div className={styles.layout}>
                <div className={styles.formCol}>
                    <Card title="إحصائيات الأداء">
                        <div className={styles.statsBox}>
                            <div className={styles.statItem}>
                                <span className={styles.statLabel}>متوسط التقييم:</span>
                                <span className={styles.statValue}>
                                    {overallAverage === null ? '---' : overallAverage.toFixed(1)}
                                </span>
                            </div>
                            <div className={styles.statItem}>
                                <span className={styles.statLabel}>التقدير العام:</span>
                                <span className={styles.ratingValue}>{getRating(overallAverage)}</span>
                            </div>
                            <Button
                                type="button"
                                variant="success"
                                size="sm"
                                aria-expanded={showYearlyDetails}
                                aria-controls="yearly-performance-details"
                                onClick={() => setShowYearlyDetails((visible) => !visible)}
                            >
                                {showYearlyDetails ? 'إخفاء التفاصيل' : 'عرض التفاصيل السنوية'}
                            </Button>
                            {showYearlyDetails && (
                                <div id="yearly-performance-details" className={styles.yearlyDetails}>
                                    {yearlyAverages.length > 0 ? yearlyAverages.map(({ year, average, rating }) => (
                                        <div key={year} className={styles.yearStats}>
                                            <div className={styles.statItem}>
                                                <span className={styles.statLabel}>السنة:</span>
                                                <span className={styles.statValue}>{year}</span>
                                            </div>
                                            <div className={styles.statItem}>
                                                <span className={styles.statLabel}>متوسط التقييم:</span>
                                                <span className={styles.statValue}>{average}</span>
                                            </div>
                                            <div className={styles.statItem}>
                                                <span className={styles.statLabel}>التقدير العام:</span>
                                                <span className={styles.ratingValue}>{rating}</span>
                                            </div>
                                        </div>
                                    )) : (
                                        <p className={styles.noData}>لا توجد تقييمات أداء مسجلة</p>
                                    )}
                                </div>
                            )}
                        </div>
                    </Card>

                    <Card title={`ملخص الجزاءات - ${penaltyYear}${newData.evaluation_half ? ` (${newData.evaluation_half})` : ''}`}>
                        <div className={styles.summaryBox}>
                            <div className={styles.statItem}>
                                <span className={styles.statLabel}>إجمالي الجزاءات للفترة:</span>
                                <span className={styles.statValue}>{filteredPenalties.length}</span>
                            </div>
                        </div>
                        {filteredPenalties.length > 0 ? (
                            <div className={styles.tableWrapper}>
                            <table className={`${styles.table} ${styles.penaltyTable}`}>
                                <thead>
                                    <tr>
                                        <th>التاريخ</th>
                                        <th>النوع</th>
                                        <th>الجزاء</th>
                                        <th>السبب</th>
                                        <th>رقم الجزاء</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredPenalties.map(rec => (
                                        <tr key={rec.penalty_id}>
                                            <td>{new Date(rec.penalty_date).toLocaleDateString('ar-EG')}</td>
                                            <td>{rec.penalty_type || '-'}</td>
                                            <td>{rec.penalty}</td>
                                            <td className={styles.notesTd}>{rec.reason}</td>
                                            <td>{rec.penalty_number || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            </div>
                        ) : (
                            <p className={styles.noData}>لا توجد جزاءات مسجلة في الفترة المحددة</p>
                        )}
                    </Card>

<Card title="إضافة تقييم جديد" actions={
    canEdit ? (
        <Button type="submit" variant="primary" size="md" disabled={saving} form="performance-form">
            {saving ? 'جاري الإضافة...' : 'إضافة سجل'}
        </Button>
    ) : (
        <p className={styles.readonlyNote}>وضع العرض فقط</p>
    )
}>
    <form id="performance-form" onSubmit={handleAdd} className={styles.formGrid}>
                            <FormField
                                disabled={!canEdit}
                                label="السنة"
                                type="select"
                                value={newData.evaluation_year}
                                onChange={(e) => setNewData({ ...newData, evaluation_year: e.target.value })}
                                options={evaluationYears}
                                required
                            />
                            <FormField
                                disabled={!canEdit}
                                label="نصف السنة"
                                type="select"
                                value={newData.evaluation_half}
                                onChange={(e) => setNewData({ ...newData, evaluation_half: e.target.value })}
                                options={['النصف الأول', 'النصف الثاني']}
                                required
                            />
                            <FormField
                                disabled={!canEdit}
                                label="الدرجة (0-100)"
                                type="number"
                                value={newData.score}
                                onChange={(e) => setNewData({ ...newData, score: e.target.value })}
                                min="0"
                                max="100"
                                required
                            />
                            <div className={styles.formFullWidth}>
                                <FormField
                                    disabled={!canEdit}
                                    label="ملاحظات"
                                    type="textarea"
                                    value={newData.notes}
                                    onChange={(e) => setNewData({ ...newData, notes: e.target.value })}
                                />
                            </div>
                            <FormField
                                disabled={!canEdit}
                                label="مسئول اعتماد التقييم"
                                type="select"
                                value={newData.evaluator}
                                onChange={(e) => setNewData({ ...newData, evaluator: e.target.value })}
                                options={evaluators}
                                required
                            />
                    {!canEdit && <p className={styles.readonlyNote}>وضع العرض فقط</p>}
                </form>
            </Card>
        </div>

                <div className={styles.listCol}>
                    {editingPerformance && (
                        <div ref={editFormAnchorRef}>
                            <Card title={`تعديل سجل الأداء رقم ${editingPerformance.id}`}>
                                <form onSubmit={handleSaveEdit} className={styles.formGrid}>
                                    <FormField
                                        disabled={editSaving}
                                        label="السنة"
                                        type="select"
                                        value={editingPerformance.data.evaluation_year}
                                        onChange={(e) => setEditingPerformance({
                                            ...editingPerformance,
                                            data: { ...editingPerformance.data, evaluation_year: e.target.value }
                                        })}
                                        options={evaluationYears}
                                        required
                                    />
                                    <FormField
                                        disabled={editSaving}
                                        label="نصف السنة"
                                        type="select"
                                        value={editingPerformance.data.evaluation_half}
                                        onChange={(e) => setEditingPerformance({
                                            ...editingPerformance,
                                            data: { ...editingPerformance.data, evaluation_half: e.target.value }
                                        })}
                                        options={['النصف الأول', 'النصف الثاني']}
                                        required
                                    />
                                    <FormField
                                        disabled={editSaving}
                                        label="الدرجة (0-100)"
                                        type="number"
                                        value={editingPerformance.data.score}
                                        onChange={(e) => setEditingPerformance({
                                            ...editingPerformance,
                                            data: { ...editingPerformance.data, score: e.target.value }
                                        })}
                                        min="0"
                                        max="100"
                                        required
                                    />
                                    <div className={styles.formFullWidth}>
                                        <FormField
                                            disabled={editSaving}
                                            label="ملاحظات"
                                            type="textarea"
                                            value={editingPerformance.data.notes}
                                            onChange={(e) => setEditingPerformance({
                                                ...editingPerformance,
                                                data: { ...editingPerformance.data, notes: e.target.value }
                                            })}
                                        />
                                    </div>
                                    <FormField
                                        disabled={editSaving}
                                        label="مسئول اعتماد التقييم"
                                        type="select"
                                        value={editingPerformance.data.evaluator}
                                        onChange={(e) => setEditingPerformance({
                                            ...editingPerformance,
                                            data: { ...editingPerformance.data, evaluator: e.target.value }
                                        })}
                                        options={evaluators}
                                        required
                                    />
                                    <div className={styles.formActions}>
                                        <Button type="submit" variant="primary" size="md" disabled={editSaving}>
                                            {editSaving ? 'جاري الحفظ...' : 'حفظ التعديل'}
                                        </Button>
                                        <Button type="button" variant="secondary" size="md" disabled={editSaving} onClick={() => setEditingPerformance(null)}>
                                            إلغاء
                                        </Button>
                                    </div>
                                </form>
                            </Card>
                        </div>
                    )}
                    <Card title="سجل الأداء">
                        {loading ? <p>جاري التحميل...</p> : (
                            <div className={styles.tableWrapper}>
                            <table className={`${styles.table} ${styles.performanceTable} ${
                                canArchive && showActions
                                    ? styles.performanceFull
                                    : canArchive
                                        ? styles.performanceArchiveOnly
                                        : showActions
                                            ? styles.performanceActionsOnly
                                            : styles.performanceBasic
                            }`}>
                                <thead>
                                    <tr>
                                        <th>معرّف السجل</th>
                                        <th>السنة</th>
                                        <th>النصف</th>
                                        <th>الدرجة</th>
                                        <th>ملاحظات</th>
                                        <th>مسئول الاعتماد</th>
                                        {canArchive && <th>حالة الأرشفة</th>}
                                        {showActions && <th>الإجراءات</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.length > 0 ? records.map((reg) => {
                                        const archiveDocument = canArchive ? getArchiveDocument(reg.performance_id) : null;
                                        const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);

                                        return (
                                            <tr key={reg.performance_id}>
                                                <td>{reg.performance_id}</td>
                                                <td>{reg.evaluation_year}</td>
                                                <td>{reg.evaluation_half}</td>
                                                <td>
                                                    <div className={styles.scoreBadge} style={{
                                                        '--score-color': reg.score >= 90 ? '#10b981' : reg.score >= 80 ? '#3b82f6' : reg.score >= 70 ? '#f59e0b' : '#ef4444'
                                                    }}>
                                                        {reg.score}
                                                    </div>
                                                </td>
                                                <td className={styles.notesTd}>{reg.notes}</td>
                                                <td className={styles.notesTd}>{reg.evaluator || '-'}</td>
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
                                                                    رقم الأرشيف: {archiveDocument.archive_number || `PERFORMANCE-${reg.performance_id}`}
                                                                </small>
                                                            </div>
                                                        ) : (
                                                            <span style={{ color: 'var(--text-muted)' }}>لا يوجد تقييم مؤرشف</span>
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
                                                                    onClick={() => handleEdit(reg)}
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
                                                                    onClick={() => handleDelete(reg.performance_id)}
                                                                    disabled={deletingPerformanceId === reg.performance_id}
                                                                >
                                                                    {deletingPerformanceId === reg.performance_id ? 'جاري الحذف...' : 'حذف'}
                                                                </Button>
                                                            )}
                                                            {canArchive && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                                <Button
                                                                    type="button"
                                      variant="primary"
                                      size="sm"
                                                                    onClick={() => setArchiveModal({ record: reg, sourceRecordId: reg.performance_id, document: null, mode: 'create' })}
                                                                >
                                                                    أرشفة التقييم
                                                                </Button>
                                                            )}
                                                            {canArchive && canModifyDocument && (
                                                                <>
                                                                    <Button
                                                                        type="button"
                                        variant="primary"
                                        size="sm"
                                                                        onClick={() => setArchiveModal({ record: reg, sourceRecordId: reg.performance_id, document: archiveDocument, mode: 'append' })}
                                                                    >
                                                                        رفع ملف آخر
                                                                    </Button>
                                                                    <Button
                                                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                                                        onClick={() => setArchiveModal({ record: reg, sourceRecordId: reg.performance_id, document: archiveDocument, mode: 'edit' })}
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
                                        <tr><td colSpan={6 + Number(canArchive) + Number(showActions)} className={styles.noData}>لا يوجد سجلات أداء مضافة بعد</td></tr>
                                    )}
                                </tbody>
                            </table>
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            {archiveModal && (
                <ArchivePanel
                    key={`${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.sourceRecordId}`}
                    open
                    compactUpload
                    compactMode={archiveModal.mode}
                    existingDocument={archiveModal.document}
                    sourceModule="performance"
                    categoryCode="performance"
                    sourceRecordId={archiveModal.sourceRecordId}
                    loadOnMount={false}
                    onUploaded={loadArchiveDocuments}
                    onClose={() => setArchiveModal(null)}
                />
            )}
        </div>
    );
}
