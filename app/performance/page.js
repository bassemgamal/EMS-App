"use client";
import { useState, useEffect } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import styles from './page.module.css';

const evaluationYears = Array.from({ length: 201 }, (_, index) => String(2100 - index));

export default function PerformancePage() {
    const { activeEmployee } = useEmployee();
    const { hasRole } = useAuth();
    const currentYear = String(new Date().getFullYear());
    const [records, setRecords] = useState([]);
    const [penaltySummary, setPenaltySummary] = useState([]);
    const [evaluators, setEvaluators] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showYearlyDetails, setShowYearlyDetails] = useState(false);
    const [newData, setNewData] = useState({
        evaluation_year: currentYear,
        evaluation_half: '',
        score: '',
        notes: '',
        evaluator: ''
    });

    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);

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
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        try {
            await apiFetch(`http://localhost:5001/api/details/performance/${id}`, { method: 'DELETE' });
            fetchRecords();
        } catch (error) {
            console.error('Delete failed:', error);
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
                            <button
                                type="button"
                                className={styles.detailsBtn}
                                aria-expanded={showYearlyDetails}
                                aria-controls="yearly-performance-details"
                                onClick={() => setShowYearlyDetails((visible) => !visible)}
                            >
                                {showYearlyDetails ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}
                            </button>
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
                            <table className={styles.table}>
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
                        ) : (
                            <p className={styles.noData}>لا توجد جزاءات مسجلة في الفترة المحددة</p>
                        )}
                    </Card>

                    <Card title="إضافة تقييم جديد">
                        <form onSubmit={handleAdd}>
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
                            <FormField
                                disabled={!canEdit}
                                label="ملاحظات"
                                type="textarea"
                                value={newData.notes}
                                onChange={(e) => setNewData({ ...newData, notes: e.target.value })}
                            />
                            <FormField
                                disabled={!canEdit}
                                label="مسئول اعتماد التقييم"
                                type="select"
                                value={newData.evaluator}
                                onChange={(e) => setNewData({ ...newData, evaluator: e.target.value })}
                                options={evaluators}
                                required
                            />
                            {canEdit ? (
                                <button type="submit" className={styles.saveBtn} disabled={saving}>
                                    {saving ? 'جاري الإضافة...' : 'إضافة سجل'}
                                </button>
                            ) : (
                                <p className={styles.readonlyNote}>وضع العرض فقط</p>
                            )}
                        </form>
                    </Card>
                </div>

                <div className={styles.listCol}>
                    <Card title="سجل الأداء">
                        {loading ? <p>جاري التحميل...</p> : (
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th>السنة</th>
                                        <th>النصف</th>
                                        <th>الدرجة</th>
                                        <th>ملاحظات</th>
                                        <th>مسئول الاعتماد</th>
                                        {canDelete && <th>الإجراءات</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.length > 0 ? records.map(reg => (
                                        <tr key={reg.performance_id}>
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
                                            {canDelete && (
                                                <td>
                                                    <button onClick={() => handleDelete(reg.performance_id)} className={styles.delBtn}>حذف</button>
                                                </td>
                                            )}
                                        </tr>
                                    )) : (
                                        <tr><td colSpan={canDelete ? "6" : "5"} className={styles.noData}>لا يوجد سجلات أداء مضافة بعد</td></tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
}
